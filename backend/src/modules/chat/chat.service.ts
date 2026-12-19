import mongoose from 'mongoose';
import Conversation, { IConversation, IConversationMember } from './models/Conversation';
import ChatMessage from './models/ChatMessage';
import User from '../../models/User';
import Block from '../../models/Block';
import Institution from '../../models/Institution';
import InstitutionMember from '../../models/InstitutionMember';
import ApiError from '../../utils/ApiError';
import { decryptText, encryptText } from '../../utils/encryption';
import { deleteFileByUrl, deleteImageByUrl, storedFile } from '../../utils/cloudinary';
import { emitTo, isOnline, setChatHooks } from '../../socket';

/*
 * Messaging: direct chats and groups, one engine for both.
 *
 * Saving always goes through here (the API calls it); afterwards every member's devices are told over the socket.
 *
 * Numbers instead of per-message flags. Each message has the next number of its chat (`seq`). Each member carries
 * `deliveredSeq` and `readSeq`. From those alone: a message's ticks (delivered or read by everyone else),
 * a chat's unread count, and who has read a message in a group.
 *
 * Who may write to whom. People who share an institution, or already have an open chat, write freely.
 * Anyone else lands as a *request*: the other person sees it apart from their chats and accepts or deletes it;
 * until then the asker may send only a few messages. A person may refuse requests altogether (messageMe: Contacts),
 * and may block anyone. In a group nobody is blocked; admins remove people instead.
 */

const MAX_TEXT = 4000;
const MOST_FILES = 5;
const MOST_MEMBERS = 256;
/** Messages someone may send before their request is accepted. */
const REQUEST_MESSAGES = 3;
const EDIT_MINUTES = 15;
/** How long a person can still delete their own message for everyone. Group admins always can. */
const UNSEND_HOURS = 24;
const ALWAYS = new Date('9999-01-01T00:00:00Z');

const same = (a: unknown, b: unknown) => String(a) === String(b);
const valid = (id: unknown) => mongoose.isValidObjectId(String(id ?? ''));
const person = (u: any) => (u ? { _id: u._id, displayName: u.displayName, username: u.username, avatar: u.avatar ?? '', org: !!u.org } : null);
const PERSON = 'displayName username avatar globalRole';
/**
 * An institution's own account is the institution, not a person: everywhere in messaging it goes by the
 * institution's name and logo, and is marked `org`. Give it plain objects (`lean`), which it changes in place.
 */
const dress = async <T extends any[]>(users: T): Promise<T> => {
    const accounts = users.filter((u) => u?.globalRole === 'Institution Admin');
    if (!accounts.length) return users;
    const places = await Institution.find({ ownerId: { $in: accounts.map((u) => u._id) } }).select('name logo ownerId');
    for (const u of accounts) {
        const place: any = places.find((p: any) => same(p.ownerId, u._id));
        if (!place) continue;
        u.displayName = place.name;
        u.avatar = place.logo || u.avatar;
        u.org = true;
    }
    return users;
};
const peopleBy = (filter: object, more = '') => User.find(filter).select(`${PERSON} ${more}`).lean().then(dress);
const gone = { _id: null, displayName: 'Deleted account', username: '', avatar: '' };

const wordsOf = (m: any): string => {
    if (m.deletedAt || !m.body) return '';
    try {
        return decryptText(m.body);
    } catch {
        return '';
    }
};
/** A message as one line, for the inbox and for reply headers. */
const preview = (m: any) =>
    m.deletedAt ? 'This message was deleted' : wordsOf(m) || (m.files?.[0] ? (m.files[0].type.startsWith('image/') ? 'Photo' : m.files[0].name) : '');

const memberOf = (conv: any, userId: unknown): IConversationMember | undefined => conv.members.find((m: any) => same(m.userId, userId));
const others = (conv: any, userId: unknown) => conv.members.filter((m: any) => !same(m.userId, userId));
const ids = (conv: any) => conv.members.map((m: any) => String(m.userId));
const muted = (m?: IConversationMember) => !!m?.mutedUntil && m.mutedUntil > new Date();
/** How far a message of this number has got: to everyone else's device, or seen by everyone else. */
const tickOf = (conv: any, senderId: unknown, seq: number) => {
    const rest = others(conv, senderId);
    if (!rest.length) return 'sent';
    return rest.every((m: any) => m.readSeq >= seq) ? 'read' : rest.every((m: any) => m.deliveredSeq >= seq) ? 'delivered' : 'sent';
};

const load = async (id: unknown, userId: string) => {
    const conv: any = valid(id) ? await Conversation.findById(id) : null;
    const me = conv && memberOf(conv, userId);
    if (!conv || !me) throw new ApiError(404, 'Chat not found');
    return { conv, me: me as IConversationMember };
};
const setMember = (convId: unknown, userId: unknown, set: Record<string, unknown>) =>
    Conversation.updateOne({ _id: convId, 'members.userId': userId }, { $set: Object.fromEntries(Object.entries(set).map(([k, v]) => [`members.$.${k}`, v])) });

/** The institutions a person is in. */
const placesOf = (userId: unknown) => InstitutionMember.find({ userId, status: 'Active' }).distinct('institutionId');
/** Everyone who shares an institution with the person. */
const sharedPeople = async (userId: unknown): Promise<string[]> =>
    (await InstitutionMember.find({ institutionId: { $in: await placesOf(userId) }, status: 'Active', userId: { $ne: userId } }).distinct('userId')).map(String);
const shares = async (a: unknown, b: unknown) =>
    !!(await InstitutionMember.exists({ userId: b, status: 'Active', institutionId: { $in: await placesOf(a) } }));
const blocks = async (me: unknown, them: unknown) => {
    const found = await Block.find({ $or: [{ blockerId: me, blockedUserId: them }, { blockerId: them, blockedUserId: me }] });
    return { byMe: found.some((b: any) => same(b.blockerId, me)), byThem: found.some((b: any) => same(b.blockerId, them)) };
};
const pairOf = (a: unknown, b: unknown) => [String(a), String(b)].sort().join(':');
const usable = { emailVerified: true, deletionStatus: 'Active', suspendedAt: null };

/** Messages as they are sent out. The same for every reader; a device works out "mine" from senderId. */
const messagesOut = async (list: any[]) => {
    const replyIds = list.map((m) => m.replyTo).filter(Boolean);
    const replies = replyIds.length ? await ChatMessage.find({ _id: { $in: replyIds } }) : [];
    const people = await peopleBy({ _id: { $in: [...list, ...replies].map((m: any) => m.senderId) } });
    const nameOf = (id: unknown) => people.find((p: any) => same(p._id, id))?.displayName ?? gone.displayName;
    return list.map((m) => {
        const reply: any = m.replyTo && replies.find((r: any) => same(r._id, m.replyTo));
        return {
            _id: m._id, conversationId: m.conversationId, seq: m.seq, senderId: m.senderId, senderName: nameOf(m.senderId),
            senderAvatar: people.find((p: any) => same(p._id, m.senderId))?.avatar ?? '',
            kind: m.kind, text: wordsOf(m), files: m.deletedAt ? [] : m.files, deleted: !!m.deletedAt, edited: !!m.editedAt,
            replyTo: reply ? { _id: reply._id, senderId: reply.senderId, senderName: nameOf(reply.senderId), text: preview(reply) } : null,
            clientId: m.clientId ?? null, at: m.createdAt
        };
    });
};
const tell = (conv: any, event: string, payload: object, alsoTo: unknown[] = []) => emitTo([...ids(conv), ...alsoTo], event, { conversationId: conv._id, ...payload });
const changed = (conv: any, alsoTo: unknown[] = []) => tell(conv, 'chat:conversation', {}, alsoTo);

/** Adds a message under the next number of its chat. */
const append = async (convId: unknown, senderId: unknown, fields: { kind?: 'text' | 'system'; text?: string; files?: unknown[]; replyTo?: unknown; clientId?: string }) => {
    const conv: any = await Conversation.findByIdAndUpdate(convId, { $inc: { seq: 1 }, $set: { lastAt: new Date() } }, { new: true });
    const message = await ChatMessage.create({
        conversationId: convId, seq: conv.seq, senderId, kind: fields.kind ?? 'text', body: fields.text ? encryptText(fields.text) : null,
        files: fields.files ?? [], replyTo: fields.replyTo, clientId: fields.clientId
    });
    // The sender has, of course, received and read their own message.
    await setMember(convId, senderId, { deliveredSeq: conv.seq, readSeq: conv.seq });
    const fresh: any = await Conversation.findById(convId);
    const [out] = await messagesOut([message]);
    tell(fresh, 'chat:message', { message: out });
    return { conv: fresh, message: out };
};
/** A line written by the server, such as "Meera added Arjun". */
const note = (conv: any, byId: unknown, text: string) => append(conv._id, byId, { kind: 'system', text });
const nameOf = async (userId: unknown) => (await peopleBy({ _id: userId }))[0]?.displayName ?? gone.displayName;
const namesOf = async (userIds: unknown[]) => {
    const found = await peopleBy({ _id: { $in: userIds } });
    return found.map((u: any) => u.displayName).join(', ');
};

/** Removes a chat with everything in it. */
const destroy = async (conv: any) => {
    const withFiles = await ChatMessage.find({ conversationId: conv._id, 'files.0': { $exists: true } }).select('files');
    await ChatMessage.deleteMany({ conversationId: conv._id });
    await conv.deleteOne();
    await Promise.all([...withFiles.flatMap((m: any) => m.files.map((f: any) => deleteFileByUrl(f.url))), deleteImageByUrl(conv.avatar)]);
};

/** Whether the person may write in the chat now, and if not, why. */
const sending = async (conv: any, userId: string) => {
    const me = memberOf(conv, userId)!;
    if (conv.kind === 'group') return conv.onlyAdminsPost && me.role === 'member' ? { ok: false, why: 'admins' } : { ok: true, why: '' };
    const other = others(conv, userId)[0];
    const them: any = other && (await User.findOne({ _id: other.userId, ...usable }).select('_id'));
    if (!them) return { ok: false, why: 'unavailable' };
    const b = await blocks(userId, other.userId);
    if (b.byMe) return { ok: false, why: 'blocked' };
    if (b.byThem) return { ok: false, why: 'unavailable' };
    if (conv.status === 'request') {
        if (!same(conv.requestedBy, userId)) return { ok: false, why: 'request' };
        if ((await ChatMessage.countDocuments({ conversationId: conv._id, senderId: userId })) >= REQUEST_MESSAGES) return { ok: false, why: 'waiting' };
    }
    return { ok: true, why: '' };
};

/** People who may be put in a group by this person: they share an institution or already chat, and neither blocked the other. */
const addable = async (userId: string, wanted: unknown[]) => {
    const list = [...new Set(wanted.map(String))].filter((id) => valid(id) && id !== userId);
    if (!list.length) return [];
    const shared = await sharedPeople(userId);
    const chats = await Conversation.find({ kind: 'direct', status: 'open', 'members.userId': userId }).select('members');
    const known = new Set([...shared, ...chats.flatMap((c: any) => ids(c))]);
    const blocked = await Block.find({ $or: [{ blockerId: userId }, { blockedUserId: userId }] });
    const barred = new Set(blocked.flatMap((b: any) => [String(b.blockerId), String(b.blockedUserId)]));
    const people = await User.find({ _id: { $in: list }, ...usable }).select('_id');
    const ok = people.map((p: any) => String(p._id)).filter((id) => known.has(id) && !barred.has(id));
    if (ok.length !== list.length) throw new ApiError(400, 'You can add people from your institutions, or people you already chat with');
    return ok;
};

export const ChatService = {
    /** The inbox: chats newest first, requests from strangers apart. */
    async list(userId: string) {
        const all: any[] = await Conversation.find({ 'members.userId': userId }).sort({ lastAt: -1 }).limit(300);
        await this.deliveredAll(userId, all);
        // A direct chat nobody has written in yet, or one the person deleted and nothing came since, is not shown.
        const convs = all.filter((c) => c.kind === 'group' || c.seq > memberOf(c, userId)!.floorSeq);
        const lasts = convs.length ? await ChatMessage.find({ $or: convs.map((c) => ({ conversationId: c._id, seq: c.seq })) }) : [];
        const unreadRows = convs.length
            ? await ChatMessage.aggregate([
                {
                    $match: {
                        kind: 'text', deletedAt: null, senderId: { $ne: new mongoose.Types.ObjectId(userId) }, hiddenFor: { $ne: new mongoose.Types.ObjectId(userId) },
                        $or: convs.map((c) => ({ conversationId: c._id, seq: { $gt: Math.max(memberOf(c, userId)!.readSeq, memberOf(c, userId)!.floorSeq) } }))
                    }
                },
                { $group: { _id: '$conversationId', n: { $sum: 1 } } }
            ])
            : [];
        const people = await peopleBy({ _id: { $in: [...convs.flatMap((c) => (c.kind === 'direct' ? ids(c) : [])), ...lasts.map((m: any) => m.senderId)] } });
        const find = (id: unknown) => people.find((p: any) => same(p._id, id));
        const items = convs.map((c) => {
            const me = memberOf(c, userId)!;
            const last: any = lasts.find((m: any) => same(m.conversationId, c._id));
            const shown = last && last.seq > me.floorSeq && !last.hiddenFor.some((h: unknown) => same(h, userId));
            const otherId = c.kind === 'direct' ? others(c, userId)[0]?.userId : null;
            const other: any = otherId && find(otherId);
            return {
                _id: c._id, kind: c.kind,
                name: c.kind === 'group' ? c.name : (other?.displayName ?? gone.displayName),
                avatar: c.kind === 'group' ? c.avatar : (other?.avatar ?? ''),
                // Whether a stranger is online is nobody's business until the request is accepted.
                other: c.kind === 'direct' ? { ...(person(other) ?? gone), online: !!other && c.status === 'open' && isOnline(other._id) } : null,
                members: c.kind === 'group' ? c.members.length : 2,
                last: shown
                    ? {
                        text: preview(last), at: last.createdAt, mine: same(last.senderId, userId), system: last.kind === 'system',
                        sender: c.kind === 'group' && last.kind === 'text' && !same(last.senderId, userId) ? (find(last.senderId)?.displayName ?? '') : '',
                        tick: same(last.senderId, userId) && last.kind === 'text' ? tickOf(c, userId, last.seq) : null
                    }
                    : null,
                lastAt: c.lastAt, unread: unreadRows.find((r: any) => same(r._id, c._id))?.n ?? 0, muted: muted(me),
                request: c.status === 'request' ? (same(c.requestedBy, userId) ? 'out' : 'in') : null
            };
        });
        return { chats: items.filter((i) => i.request !== 'in'), requests: items.filter((i) => i.request === 'in') };
    },

    /** What the badges show: chats with something new (muted ones left out) and requests waiting. */
    async unread(userId: string) {
        const { chats, requests } = await this.list(userId);
        return { chats: chats.filter((c) => c.unread > 0 && !c.muted).length, requests: requests.length };
    },

    /** One chat, with what the screen needs to draw its header, its members and its ticks. */
    async detail(id: unknown, userId: string) {
        const { conv, me } = await load(id, userId);
        const people = await peopleBy({ _id: { $in: ids(conv) } }, 'lastSeen');
        const find = (uid: unknown) => people.find((p: any) => same(p._id, uid));
        const otherId = conv.kind === 'direct' ? others(conv, userId)[0]?.userId : null;
        const other: any = otherId && find(otherId);
        const b = otherId ? await blocks(userId, otherId) : { byMe: false, byThem: false };
        const hidden = b.byThem || conv.status === 'request';
        const rank = { owner: 0, admin: 1, member: 2 } as Record<string, number>;
        return {
            _id: conv._id, kind: conv.kind, status: conv.status,
            name: conv.kind === 'group' ? conv.name : (other?.displayName ?? gone.displayName),
            avatar: conv.kind === 'group' ? conv.avatar : (other?.avatar ?? ''),
            description: conv.description, onlyAdminsPost: conv.onlyAdminsPost,
            other: conv.kind === 'direct'
                ? { ...(person(other) ?? gone), online: !!other && !hidden && isOnline(other._id), lastSeen: hidden ? null : (other?.lastSeen ?? null) }
                : null,
            members: conv.kind === 'group'
                ? conv.members
                    .map((m: any) => ({ ...(person(find(m.userId)) ?? { ...gone, _id: m.userId }), role: m.role, online: isOnline(m.userId) }))
                    .sort((x: any, y: any) => rank[x.role] - rank[y.role] || x.displayName.localeCompare(y.displayName))
                : [],
            myRole: me.role, muted: muted(me), mutedUntil: muted(me) ? me.mutedUntil : null,
            request: conv.status === 'request' ? (same(conv.requestedBy, userId) ? 'out' : 'in') : null,
            blockedByMe: b.byMe, send: await sending(conv, userId),
            seq: conv.seq, floorSeq: me.floorSeq,
            // Where everyone else has got to, for the ticks.
            receipts: others(conv, userId).map((m: any) => ({ userId: m.userId, deliveredSeq: m.deliveredSeq, readSeq: m.readSeq }))
        };
    },

    /** A page of messages, oldest first. `before` pages back; `after` fetches what was missed. */
    async messages(id: unknown, userId: string, q: { before?: unknown; after?: unknown; limit?: unknown }) {
        const { conv, me } = await load(id, userId);
        const limit = Math.min(Math.max(Number(q.limit) || 40, 1), 100);
        const seq: any = { $gt: me.floorSeq };
        const after = Number(q.after);
        const before = Number(q.before);
        if (Number.isInteger(after) && after > me.floorSeq) seq.$gt = after;
        if (Number.isInteger(before) && before > 0) seq.$lt = before;
        const forward = q.after !== undefined;
        const found = await ChatMessage.find({ conversationId: conv._id, seq, hiddenFor: { $ne: userId } }).sort({ seq: forward ? 1 : -1 }).limit(limit + 1);
        const more = found.length > limit;
        const page = found.slice(0, limit);
        return { messages: await messagesOut(forward ? page : page.reverse()), more };
    },

    async send(id: unknown, userId: string, body: { text?: unknown; replyTo?: unknown; clientId?: unknown }, uploaded: Express.Multer.File[] = []) {
        const { conv, me } = await load(id, userId);
        const allowed = await sending(conv, userId);
        if (!allowed.ok) {
            throw new ApiError(403, {
                admins: 'Only admins can send messages here', blocked: 'You blocked this person', request: 'Accept the request to answer',
                waiting: 'Wait for an answer before sending more', unavailable: 'You cannot message this person'
            }[allowed.why] ?? 'You cannot send messages here');
        }
        const text = String(body.text ?? '').trim();
        if (text.length > MAX_TEXT) throw new ApiError(400, 'That message is too long');
        if (uploaded.length > MOST_FILES) throw new ApiError(400, `At most ${MOST_FILES} files in one message`);
        if (!text && !uploaded.length) throw new ApiError(400, 'Write a message');
        const clientId = typeof body.clientId === 'string' && body.clientId.length <= 64 ? body.clientId : undefined;
        if (clientId) {
            // The same message arriving twice (a retry after a lost answer) is the same message.
            const again = await ChatMessage.findOne({ conversationId: conv._id, senderId: userId, clientId });
            if (again) return (await messagesOut([again]))[0];
        }
        let replyTo: unknown;
        if (body.replyTo !== undefined && body.replyTo !== null && body.replyTo !== '') {
            const target: any = valid(body.replyTo) ? await ChatMessage.findOne({ _id: body.replyTo, conversationId: conv._id, kind: 'text', seq: { $gt: me.floorSeq } }) : null;
            if (!target) throw new ApiError(400, 'The message you are answering is gone');
            replyTo = target._id;
        }
        const { message } = await append(conv._id, userId, { text, files: uploaded.map((f) => storedFile(f)), replyTo, clientId });
        return message;
    },

    /** The person has seen the chat up to this message. */
    async read(id: unknown, userId: string, upTo: unknown) {
        const { conv, me } = await load(id, userId);
        const seq = Math.min(Number.isInteger(Number(upTo)) ? Number(upTo) : conv.seq, conv.seq);
        // Looking at a stranger's request does not tell them it was seen.
        if (conv.status === 'request' && !same(conv.requestedBy, userId)) return { readSeq: me.readSeq };
        if (seq > me.readSeq) {
            await setMember(conv._id, userId, { readSeq: seq, deliveredSeq: Math.max(seq, me.deliveredSeq) });
            tell(conv, 'chat:receipt', { userId, readSeq: seq, deliveredSeq: Math.max(seq, me.deliveredSeq) });
        }
        return { readSeq: Math.max(seq, me.readSeq) };
    },
    async delivered(userId: string, id: string, upTo: number) {
        const { conv, me } = await load(id, userId);
        const seq = Math.min(upTo, conv.seq);
        if (seq <= me.deliveredSeq) return;
        await setMember(conv._id, userId, { deliveredSeq: seq });
        tell(conv, 'chat:receipt', { userId, readSeq: me.readSeq, deliveredSeq: seq });
    },
    /** A device of the person is here: everything sent to them has now arrived. */
    async deliveredAll(userId: string, known?: any[]) {
        const convs = known ?? (await Conversation.find({ 'members.userId': userId }));
        for (const conv of convs) {
            const me = memberOf(conv, userId)!;
            if (me.deliveredSeq >= conv.seq) continue;
            await setMember(conv._id, userId, { deliveredSeq: conv.seq });
            me.deliveredSeq = conv.seq;
            tell(conv, 'chat:receipt', { userId, readSeq: me.readSeq, deliveredSeq: conv.seq });
        }
    },
    async typing(userId: string, id: string, on: boolean) {
        const { conv } = await load(id, userId);
        if (!(await sending(conv, userId)).ok) return;
        emitTo(others(conv, userId).map((m: any) => m.userId), 'chat:typing', { conversationId: conv._id, userId, name: await nameOf(userId), on });
    },
    /** People whose screens show whether this person is online: those they have a direct chat with. */
    async audience(userId: string) {
        const convs = await Conversation.find({ kind: 'direct', status: 'open', 'members.userId': userId }).select('members');
        return convs.flatMap((c: any) => ids(c)).filter((id: string) => id !== userId);
    },

    async edit(messageId: unknown, userId: string, rawText: unknown) {
        const m: any = valid(messageId) ? await ChatMessage.findById(messageId) : null;
        if (!m) throw new ApiError(404, 'Message not found');
        const { conv } = await load(m.conversationId, userId);
        if (!same(m.senderId, userId) || m.kind !== 'text' || m.deletedAt) throw new ApiError(403, 'You can change only your own messages');
        if (Date.now() - m.createdAt.getTime() > EDIT_MINUTES * 60_000) throw new ApiError(400, `A message can be changed for ${EDIT_MINUTES} minutes`);
        const text = String(rawText ?? '').trim();
        if (!text && !m.files.length) throw new ApiError(400, 'Write a message');
        if (text.length > MAX_TEXT) throw new ApiError(400, 'That message is too long');
        m.body = text ? encryptText(text) : null;
        m.editedAt = new Date();
        await m.save();
        const [out] = await messagesOut([m]);
        tell(conv, 'chat:update', { message: out });
        return out;
    },

    /** `everyone`: the sender (for a day) or a group admin takes the message back. Otherwise it is hidden for this person alone. */
    async remove(messageId: unknown, userId: string, everyone: boolean) {
        const m: any = valid(messageId) ? await ChatMessage.findById(messageId) : null;
        if (!m) throw new ApiError(404, 'Message not found');
        const { conv, me } = await load(m.conversationId, userId);
        if (m.seq <= me.floorSeq || m.kind !== 'text') throw new ApiError(404, 'Message not found');
        if (!everyone) {
            await ChatMessage.updateOne({ _id: m._id }, { $addToSet: { hiddenFor: userId } });
            emitTo([userId], 'chat:update', { conversationId: conv._id, removed: m._id });
            return { removed: m._id };
        }
        const mine = same(m.senderId, userId);
        const admin = conv.kind === 'group' && me.role !== 'member';
        if (!mine && !admin) throw new ApiError(403, 'You can delete only your own messages for everyone');
        if (mine && !admin && Date.now() - m.createdAt.getTime() > UNSEND_HOURS * 3600_000) throw new ApiError(400, 'This message is too old to delete for everyone');
        if (!m.deletedAt) {
            const files = m.files.map((f: any) => f.url);
            m.deletedAt = new Date();
            m.body = null;
            m.files = [];
            await m.save();
            await Promise.all(files.map((u: string) => deleteFileByUrl(u)));
        }
        const [out] = await messagesOut([m]);
        tell(conv, 'chat:update', { message: out });
        return out;
    },

    /** A platform admin takes a reported message away, for everyone. */
    async adminRemove(messageId: unknown) {
        const m: any = valid(messageId) ? await ChatMessage.findById(messageId) : null;
        if (!m || m.deletedAt) return;
        const conv = await Conversation.findById(m.conversationId);
        const files = m.files.map((f: any) => f.url);
        m.deletedAt = new Date();
        m.body = null;
        m.files = [];
        await m.save();
        await Promise.all(files.map((u: string) => deleteFileByUrl(u)));
        if (conv) tell(conv, 'chat:update', { message: (await messagesOut([m]))[0] });
    },

    /** Opens the chat with one person, making it if there is none. A stranger's chat starts as a request. */
    async startDirect(userId: string, otherId: unknown) {
        if (!valid(otherId) || same(otherId, userId)) throw new ApiError(400, 'Choose a person');
        const other: any = await User.findOne({ _id: otherId, ...usable }).select('privacySettings');
        if (!other) throw new ApiError(404, 'Person not found');
        const pair = pairOf(userId, otherId);
        const existing: any = await Conversation.findOne({ pair });
        if (existing) return { _id: existing._id };
        if ((await blocks(userId, otherId)).byThem) throw new ApiError(403, 'You cannot message this person');
        const known = await shares(userId, otherId);
        if (!known && other.privacySettings?.messageMe === 'Contacts') throw new ApiError(403, 'This person takes messages only from people in their institutions');
        try {
            const made = await Conversation.create({
                kind: 'direct', pair, status: known ? 'open' : 'request', requestedBy: known ? undefined : userId, createdBy: userId,
                members: [{ userId, role: 'member' }, { userId: otherId, role: 'member' }]
            });
            return { _id: made._id };
        } catch (e: any) {
            // Both people opened it at the same moment.
            if (e?.code === 11000) return { _id: (await Conversation.findOne({ pair }))._id };
            throw e;
        }
    },
    async accept(id: unknown, userId: string) {
        const { conv } = await load(id, userId);
        if (conv.status !== 'request' || same(conv.requestedBy, userId)) throw new ApiError(400, 'There is nothing to accept');
        conv.status = 'open';
        conv.requestedBy = undefined;
        await conv.save();
        changed(conv);
        return { _id: conv._id };
    },
    /** Deletes a request, for both people. */
    async decline(id: unknown, userId: string) {
        const { conv } = await load(id, userId);
        if (conv.status !== 'request' || same(conv.requestedBy, userId)) throw new ApiError(400, 'There is nothing to delete');
        const everyone = ids(conv);
        await destroy(conv);
        emitTo(everyone, 'chat:conversation', { conversationId: conv._id, gone: true });
    },

    async createGroup(userId: string, body: { name?: unknown; memberIds?: unknown }, avatar = '') {
        const name = String(body.name ?? '').trim();
        if (name.length < 2 || name.length > 60) throw new ApiError(400, 'Give the group a name of 2 to 60 letters');
        const wanted = Array.isArray(body.memberIds) ? body.memberIds : body.memberIds ? [body.memberIds] : [];
        const members = await addable(userId, wanted);
        if (!members.length) throw new ApiError(400, 'Choose at least one person');
        if (members.length + 1 > MOST_MEMBERS) throw new ApiError(400, `A group holds up to ${MOST_MEMBERS} people`);
        const conv = await Conversation.create({
            kind: 'group', name, avatar, createdBy: userId,
            members: [{ userId, role: 'owner' }, ...members.map((m) => ({ userId: m, role: 'member' }))]
        });
        await note(conv, userId, `${await nameOf(userId)} made the group`);
        return { _id: conv._id };
    },

    /** Name, description, picture and who may write. Admins only. `avatar` is a new address, '' to remove, undefined to keep. */
    async updateGroup(id: unknown, userId: string, body: { name?: unknown; description?: unknown; onlyAdminsPost?: unknown }, avatar?: string) {
        const { conv, me } = await load(id, userId);
        if (conv.kind !== 'group' || me.role === 'member') throw new ApiError(403, 'Only admins can change the group');
        const old = conv.avatar;
        const lines: string[] = [];
        const who = await nameOf(userId);
        if (body.name !== undefined) {
            const name = String(body.name).trim();
            if (name.length < 2 || name.length > 60) throw new ApiError(400, 'Give the group a name of 2 to 60 letters');
            if (name !== conv.name) lines.push(`${who} named the group ${name}`);
            conv.name = name;
        }
        if (body.description !== undefined) {
            const description = String(body.description).trim();
            if (description.length > 500) throw new ApiError(400, 'That description is too long');
            conv.description = description;
        }
        if (body.onlyAdminsPost !== undefined) {
            const only = body.onlyAdminsPost === true || body.onlyAdminsPost === 'true';
            if (only !== conv.onlyAdminsPost) lines.push(only ? `${who} let only admins send messages` : `${who} let everyone send messages`);
            conv.onlyAdminsPost = only;
        }
        if (avatar !== undefined) {
            if (avatar !== old) lines.push(avatar ? `${who} changed the group's picture` : `${who} removed the group's picture`);
            conv.avatar = avatar;
        }
        await conv.save();
        if (avatar !== undefined && old && old !== avatar) await deleteImageByUrl(old);
        for (const line of lines) await note(conv, userId, line);
        if (!lines.length) changed(conv);
        return { _id: conv._id };
    },

    async addMembers(id: unknown, userId: string, wanted: unknown) {
        const { conv, me } = await load(id, userId);
        if (conv.kind !== 'group' || me.role === 'member') throw new ApiError(403, 'Only admins can add people');
        const fresh = (await addable(userId, Array.isArray(wanted) ? wanted : [])).filter((u) => !memberOf(conv, u));
        if (!fresh.length) throw new ApiError(400, 'Choose someone who is not in the group yet');
        if (conv.members.length + fresh.length > MOST_MEMBERS) throw new ApiError(400, `A group holds up to ${MOST_MEMBERS} people`);
        // Someone new sees the group from the moment they are added.
        await Conversation.updateOne({ _id: conv._id }, {
            $push: { members: { $each: fresh.map((u) => ({ userId: u, role: 'member', floorSeq: conv.seq, readSeq: conv.seq, deliveredSeq: conv.seq })) } }
        });
        await note(conv, userId, `${await nameOf(userId)} added ${await namesOf(fresh)}`);
        return { added: fresh.length };
    },

    /** Removing oneself is leaving. Admins remove members; only the owner removes an admin. */
    async removeMember(id: unknown, userId: string, targetId: unknown) {
        const { conv, me } = await load(id, userId);
        if (conv.kind !== 'group') throw new ApiError(400, 'This is not a group');
        const target = memberOf(conv, targetId);
        if (!target) throw new ApiError(404, 'That person is not in the group');
        const self = same(targetId, userId);
        if (!self) {
            if (me.role === 'member' || target.role === 'owner' || (target.role === 'admin' && me.role !== 'owner')) throw new ApiError(403, 'You cannot remove this person');
        }
        const left = others(conv, targetId);
        if (!left.length) {
            await destroy(conv);
            emitTo([targetId], 'chat:conversation', { conversationId: conv._id, gone: true });
            return { gone: true };
        }
        const update: any = { $pull: { members: { userId: target.userId } } };
        await Conversation.updateOne({ _id: conv._id }, update);
        if (target.role === 'owner') {
            // The group must keep an owner: the longest-serving admin, or else member.
            const heir = [...left].sort((a: any, b: any) => Number(b.role === 'admin') - Number(a.role === 'admin') || a.joinedAt.getTime() - b.joinedAt.getTime())[0];
            await setMember(conv._id, heir.userId, { role: 'owner' });
        }
        await note(conv, userId, self ? `${await nameOf(userId)} left` : `${await nameOf(userId)} removed ${await nameOf(targetId)}`);
        emitTo([targetId], 'chat:conversation', { conversationId: conv._id, gone: true });
        return { gone: false };
    },

    /** The owner makes a member an admin, or an admin a member again. */
    async setRole(id: unknown, userId: string, targetId: unknown, role: unknown) {
        const { conv, me } = await load(id, userId);
        const target = memberOf(conv, targetId);
        if (conv.kind !== 'group' || me.role !== 'owner') throw new ApiError(403, 'Only the owner can change this');
        if (!target || target.role === 'owner' || (role !== 'admin' && role !== 'member')) throw new ApiError(400, 'Choose a member and a role');
        if (target.role === role) return { role };
        await setMember(conv._id, targetId, { role });
        await note(conv, userId, role === 'admin' ? `${await nameOf(userId)} made ${await nameOf(targetId)} an admin` : `${await nameOf(targetId)} is no longer an admin`);
        return { role };
    },

    /** `until`: a time, 'always', or nothing to end the quiet. */
    async mute(id: unknown, userId: string, until: unknown) {
        const { conv } = await load(id, userId);
        const when = until === 'always' ? ALWAYS : until ? new Date(String(until)) : null;
        if (when && Number.isNaN(when.getTime())) throw new ApiError(400, 'Choose how long');
        await setMember(conv._id, userId, { mutedUntil: when });
        emitTo([userId], 'chat:conversation', { conversationId: conv._id });
        return { muted: !!when && when > new Date() };
    },

    /** Deletes the chat for this person only: its messages are gone for them, and it comes back when something new arrives. */
    async clear(id: unknown, userId: string) {
        const { conv } = await load(id, userId);
        await setMember(conv._id, userId, { floorSeq: conv.seq, readSeq: conv.seq, deliveredSeq: conv.seq });
        emitTo([userId], 'chat:conversation', { conversationId: conv._id });
    },

    /** People to write to: those of the person's institutions, and anyone else found by username. */
    async people(userId: string, rawQ: unknown) {
        const q = String(rawQ ?? '').trim().slice(0, 40).replace(/^@/, '');
        const words = q ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
        const shared = await sharedPeople(userId);
        const barred = (await Block.find({ blockedUserId: userId }).distinct('blockerId')).map(String);
        // Found by name as it is shown, which for an institution's account is the institution's name.
        const all = await peopleBy({ _id: { $in: shared.filter((id) => !barred.includes(id)) }, ...usable });
        const near = all
            .filter((u: any) => !words || words.test(u.displayName) || words.test(u.username))
            .sort((x: any, y: any) => x.displayName.localeCompare(y.displayName))
            .slice(0, 60);
        // Outside one's institutions a person is found only by the start of their username, and only if they take requests.
        const far = q.length >= 3
            ? await dress(
                await User.find({
                    _id: { $nin: [...shared, ...barred, userId] }, ...usable, username: new RegExp(`^${q.replace(/[^a-z0-9_]/gi, '')}`, 'i'),
                    globalRole: { $ne: 'Platform Admin' }, 'privacySettings.messageMe': { $ne: 'Contacts' }
                }).select(PERSON).sort({ username: 1 }).limit(10).lean()
            )
            : [];
        return [...near.map((u: any) => ({ ...person(u), known: true })), ...far.map((u: any) => ({ ...person(u), known: false }))];
    },

    async blocked(userId: string) {
        const list = await Block.find({ blockerId: userId }).sort({ createdAt: -1 });
        const people = await peopleBy({ _id: { $in: list.map((b: any) => b.blockedUserId) } });
        return list.map((b: any) => person(people.find((p: any) => same(p._id, b.blockedUserId)))).filter(Boolean);
    },
    async block(userId: string, otherId: unknown, on: boolean) {
        if (!valid(otherId) || same(otherId, userId)) throw new ApiError(400, 'Choose a person');
        if (on) await Block.updateOne({ blockerId: userId, blockedUserId: otherId }, { $setOnInsert: { blockerId: userId, blockedUserId: otherId } }, { upsert: true });
        else await Block.deleteOne({ blockerId: userId, blockedUserId: otherId });
        const conv = await Conversation.findOne({ pair: pairOf(userId, otherId) });
        if (conv) changed(conv);
        return { blocked: on };
    },

    async settings(userId: string, change?: { messageMe?: unknown }) {
        if (change?.messageMe !== undefined) {
            if (!['Everyone', 'Contacts'].includes(String(change.messageMe))) throw new ApiError(400, 'Choose who can message you');
            await User.updateOne({ _id: userId }, { 'privacySettings.messageMe': change.messageMe });
        }
        const user: any = await User.findById(userId).select('privacySettings');
        return { messageMe: user?.privacySettings?.messageMe ?? 'Everyone' };
    }
};

setChatHooks({
    audience: (userId) => ChatService.audience(userId),
    typing: (userId, id, on) => ChatService.typing(userId, id, on),
    delivered: (userId, id, seq) => ChatService.delivered(userId, id, seq),
    deliveredAll: (userId) => ChatService.deliveredAll(userId)
});

export type { IConversation };
