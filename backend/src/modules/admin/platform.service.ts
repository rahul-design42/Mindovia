import { Share, sharedWords } from '../share/share.service';
import crypto from 'crypto';
import mongoose from 'mongoose';
import PlatformSetting from '../../models/PlatformSetting';
import ErrorReport from '../../models/ErrorReport';
import Report, { REPORT_REASONS } from '../../models/Report';
import User from '../../models/User';
import Institution from '../../models/Institution';
import Conversation from '../chat/models/Conversation';
import ChatMessage from '../chat/models/ChatMessage';
import KeptMessage from '../chat/models/KeptMessage';
import ApiError from '../../utils/ApiError';
import { decryptText } from '../../utils/encryption';

/*
 * The parts of running the platform that everyone's requests touch: the admins' switches (maintenance, the oldest
 * app version still accepted), the collecting of errors, and the making of reports.
 * What only platform admins do is in `admin.service.ts`.
 */

const KEEP_MS = 15_000;
let cached: { at: number; value: any } | null = null;
const text = (v: unknown, most: number) => String(v ?? '').trim().slice(0, most);
const valid = (id: unknown) => mongoose.isValidObjectId(String(id ?? ''));

/** 1 when a is newer than b, -1 when older, 0 when the same. "1.2" and "1.2.0" are the same. */
export const compareVersions = (a: string, b: string) => {
    const [x, y] = [a, b].map((v) => v.split('.').map((n) => parseInt(n, 10) || 0));
    for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0) ? 1 : -1;
    return 0;
};

/** What a message says, for the admins who read a report. */
const wordsOf = (m: any): string => {
    let said = '';
    try {
        said = m.body ? decryptText(m.body) : '';
    } catch {
        // Cannot be read any more.
    }
    const files = m.files?.length ? `[${m.files.map((f: any) => f.name).join(', ')}]` : '';
    const shared = m.shared?.itemId ? `[${sharedWords(m.shared)}]` : '';
    return [said, files, shared].filter(Boolean).join('\n');
};
/** The last messages one person sent another in private, those taken back included. */
const recentFrom = async (senderId: string, to: string) => {
    const chat = await Conversation.findOne({ pair: [senderId, to].sort().join(':') }).select('_id');
    const [there, kept]: [any[], any[]] = await Promise.all([
        chat ? ChatMessage.find({ conversationId: chat._id, senderId, kind: 'text', deletedAt: null }).sort({ seq: -1 }).limit(10) : [],
        // `to` with one name only: a private chat, not a group.
        KeptMessage.find({ senderId, to: [to] }).sort({ sentAt: -1 }).limit(10)
    ]);
    return [...there.map((m) => ({ at: m.createdAt as Date, text: wordsOf(m) })), ...kept.map((m) => ({ at: m.sentAt as Date, text: `(${m.why === 'edited' ? 'before an edit' : 'deleted'}) ${wordsOf(m)}` }))]
        .sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 10).reverse().map((m) => m.text.slice(0, 300)).join('\n');
};

const MOST_PEOPLE = 200;
const REPORTS_A_DAY = 20;

export const Platform = {
    /** The switches. Read from memory for a few seconds at a time: every request asks. */
    async settings(fresh = false) {
        if (!fresh && cached && Date.now() - cached.at < KEEP_MS) return cached.value;
        const found: any = await PlatformSetting.findOne({ key: 'main' }).lean();
        const value = {
            maintenance: !!found?.maintenance, maintenanceMessage: found?.maintenanceMessage ?? '', minVersion: found?.minVersion ?? '',
            storeUrl: found?.storeUrl ?? '', supportEmail: found?.supportEmail ?? ''
        };
        cached = { at: Date.now(), value };
        return value;
    },
    async saveSettings(change: Record<string, unknown>) {
        const set: Record<string, unknown> = {};
        if (change.maintenance !== undefined) set.maintenance = change.maintenance === true;
        if (change.maintenanceMessage !== undefined) set.maintenanceMessage = text(change.maintenanceMessage, 300);
        if (change.minVersion !== undefined) {
            const v = text(change.minVersion, 20);
            if (v && !/^\d+(\.\d+){0,2}$/.test(v)) throw new ApiError(400, 'Write the version like 1.2.0');
            set.minVersion = v;
        }
        if (change.storeUrl !== undefined) {
            const v = text(change.storeUrl, 300);
            if (v && !/^https:\/\/\S+$/.test(v)) throw new ApiError(400, 'The store link must start with https://');
            set.storeUrl = v;
        }
        if (change.supportEmail !== undefined) {
            const v = text(change.supportEmail, 120).toLowerCase();
            if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new ApiError(400, 'That email address does not look right');
            set.supportEmail = v;
        }
        await PlatformSetting.updateOne({ key: 'main' }, { $set: set, $setOnInsert: { key: 'main' } }, { upsert: true });
        return this.settings(true);
    },
    /** What an app asks when it opens: may it go on? */
    async status(version: unknown) {
        const s = await this.settings();
        const mine = text(version, 20);
        return {
            maintenance: s.maintenance, message: s.maintenance ? s.maintenanceMessage : '',
            mustUpdate: !!s.minVersion && /^\d+(\.\d+){0,2}$/.test(mine) && compareVersions(mine, s.minVersion) < 0,
            storeUrl: s.storeUrl, supportEmail: s.supportEmail
        };
    },

    /** Keeps an error, or counts it once more if it is already known. Never throws. */
    async recordError(source: 'app' | 'server', e: { message?: unknown; stack?: unknown; where?: unknown; platform?: unknown; version?: unknown }, userId?: unknown) {
        try {
            const message = text(e.message, 500);
            if (!message) return;
            const stack = String(e.stack ?? '').slice(0, 6000);
            const frame = stack.split('\n').map((l) => l.trim()).find((l) => l.startsWith('at ')) ?? '';
            // Numbers and ids differ from one time to the next; the error is the same.
            const shape = message.replace(/[0-9a-f]{24}/gi, '#').replace(/\d+/g, '#').slice(0, 200);
            const fingerprint = crypto.createHash('sha1').update(`${source}|${shape}|${frame.replace(/:\d+:\d+/g, '')}`).digest('hex');
            const now = new Date();
            await ErrorReport.updateOne(
                { fingerprint },
                {
                    $setOnInsert: { source, message, stack, firstAt: now },
                    // One that comes back after being marked fixed is open again.
                    $set: { lastAt: now, where: text(e.where, 200), platform: text(e.platform, 40), version: text(e.version, 20), status: 'open' },
                    $inc: { count: 1 }
                },
                { upsert: true }
            );
            if (valid(userId)) await ErrorReport.updateOne({ fingerprint, [`users.${MOST_PEOPLE - 1}`]: { $exists: false } }, { $addToSet: { users: userId } });
        } catch (problem) {
            console.error('Could not keep an error report:', problem);
        }
    },

    /** Someone reports a person, a message they received, or an institution. Saying it twice is saying it once. */
    async report(userId: string, body: { kind?: unknown; targetId?: unknown; reason?: unknown; description?: unknown }) {
        const kind = String(body.kind ?? '');
        const reason = String(body.reason ?? '');
        if (!['user', 'message', 'institution'].includes(kind) || !valid(body.targetId)) throw new ApiError(400, 'Choose what to report');
        if (!REPORT_REASONS.includes(reason)) throw new ApiError(400, 'Choose a reason');
        const description = text(body.description, 1000);
        if (reason === 'other' && description.length < 5) throw new ApiError(400, 'Tell us what is wrong');
        const targetId = String(body.targetId);

        let reportedUserId: unknown;
        let snapshot = '';
        if (kind === 'user') {
            if (targetId === userId) throw new ApiError(400, 'You cannot report yourself');
            if (!(await User.exists({ _id: targetId, deletionStatus: { $ne: 'Deleted' } }))) throw new ApiError(404, 'Person not found');
            reportedUserId = targetId;
            snapshot = await recentFrom(targetId, userId);
        } else if (kind === 'message') {
            const there: any = await ChatMessage.findById(targetId);
            // Taken back, or gone with its chat: what it said is in the copy.
            const copy: any = !there || there.deletedAt ? await KeptMessage.findOne({ messageId: targetId, why: { $ne: 'edited' }, to: userId }).sort({ keptAt: -1 }) : null;
            const message: any = copy ?? there;
            // Only a message the person can read or was sent, from someone else.
            const allowed = !!copy || (there && there.kind === 'text' && (await Conversation.exists({ _id: there.conversationId, 'members.userId': userId })));
            if (!allowed) throw new ApiError(404, 'Message not found');
            if (String(message.senderId) === userId) throw new ApiError(400, 'You cannot report your own message');
            reportedUserId = message.senderId;
            snapshot = [wordsOf(message), await Share.excerpt(message.shared)].filter(Boolean).join('\n');
        } else if (!(await Institution.exists({ _id: targetId }))) throw new ApiError(404, 'Institution not found');

        const again = await Report.findOne({ reporterId: userId, kind, targetId, status: 'open' });
        if (again) return { _id: again._id };
        const today = await Report.countDocuments({ reporterId: userId, createdAt: { $gt: new Date(Date.now() - 86400_000) } });
        if (today >= REPORTS_A_DAY) throw new ApiError(429, 'You have sent many reports today. Please try again tomorrow.');
        const made = await Report.create({ reporterId: userId, kind, targetId, reportedUserId, reason, description, snapshot: snapshot.slice(0, 2000) });
        return { _id: made._id };
    }
};
