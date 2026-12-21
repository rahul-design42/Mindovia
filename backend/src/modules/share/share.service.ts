import mongoose from 'mongoose';
import SharedItem, { SharedKind, SharedRefType } from './SharedItem';
import SavedItem from '../../models/SavedItem';
import Homework from '../../models/Homework';
import Material from '../../models/Material';
import Class from '../../models/Class';
import InstitutionMember from '../../models/InstitutionMember';
import User from '../../models/User';
import ChatMessage from '../chat/models/ChatMessage';
import KeptMessage from '../chat/models/KeptMessage';
import Exam from '../exam/models/Exam';
import ExamResult from '../exam/models/ExamResult';
import { ExamEngine, examOver, resultsOut } from '../exam/services/exam-engine.service';
import LibraryItem from '../library/models/LibraryItem';
import { isPaper, Library } from '../library/library.service';
import { entryOf } from '../library/papers';
import ApiError from '../../utils/ApiError';
import { fileOut } from '../../utils/cloudinary';
import { dropFiles } from '../../utils/files';
import { ADMINS, memberWith, myInstitutionIds } from '../../utils/membership';

/**
 * Sharing over the chat: exams, past papers, homework, notes and lectures.
 *
 * Sending makes a frozen copy (SharedItem) and the message points to it. Whoever can read the message may add it, which
 * makes a copy that is theirs alone: an exam in My exams, or a SavedItem. So nothing depends on the original any more,
 * and nothing of the sender goes along: no attempts, results, answers handed in, marks or remarks.
 * A past paper is the same for everyone, so adding one only puts it on the person's list.
 *
 * Who may share: whoever can open the thing themselves. For exams given to an institution see `ExamEngine.shareable`.
 */

const same = (a: unknown, b: unknown) => String(a) === String(b);
const valid = (id: unknown): id is string => typeof id === 'string' && mongoose.isValidObjectId(id);
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const lineOf = (...parts: (string | false | undefined | null)[]) => parts.filter(Boolean).join(' · ');
const examLine = (questions: number, minutes: number, marks: number) => lineOf(count(questions, 'question'), `${minutes} min`, `${marks} marks`);
const SHARES_AN_HOUR = 100;
/** The database takes 16 MB in one piece. */
const MOST_BYTES = 12 * 1024 * 1024;
const MOST_LISTED = 200;

export const KIND_NAME: Record<SharedKind, string> = { exam: 'Exam', paper: 'Past paper', homework: 'Homework', note: 'Note', lecture: 'Lecture' };
export const refOf = (item: any): SharedRefType => ({ itemId: item._id, kind: item.kind, title: item.title, line: item.line });
/** As one line, for the inbox, notifications and reports. */
export const sharedWords = (ref?: SharedRefType | null) => (ref?.itemId ? `${KIND_NAME[ref.kind]}: ${ref.title}` : '');

/** The classes whose work this person sees, in institutions that are open. Their own places only, also for a platform admin. */
const myClassIds = async (userId: string) => {
    const places = await myInstitutionIds(userId);
    const members: any[] = await InstitutionMember.find({ userId, status: 'Active', institutionId: { $in: places } }).select('institutionId role').lean();
    const of = (test: (role: string) => boolean) => members.filter((m) => test(m.role)).map((m) => m.institutionId);
    return Class.find({
        $or: [
            { institutionId: { $in: of((r) => r === 'Student') }, students: userId },
            { institutionId: { $in: of((r) => ADMINS.includes(r)) } },
            { institutionId: { $in: of((r) => r === 'Teacher') }, $or: [{ teacherId: userId }, { 'subjects.teacherId': userId }] }
        ]
    }).distinct('_id');
};
/** Whether the person can open this class's work: its students, and the staff of its institution. */
const inClass = async (classId: unknown, userId: string) => {
    const cls: any = await Class.findById(classId).select('institutionId students').lean();
    const member: any = cls && (await InstitutionMember.findOne({ institutionId: cls.institutionId, userId, status: 'Active' }).select('role').lean());
    if (!member || !(await myInstitutionIds(userId)).some((id: unknown) => same(id, cls.institutionId))) return false;
    return member.role !== 'Student' || cls.students.some((s: unknown) => same(s, userId));
};

const classWork = (kind: SharedKind, x: any, words: string) => ({
    kind, title: x.title as string, line: x.subject as string, sourceId: String(x._id),
    pack: { text: words, subject: x.subject ?? '', url: x.url ?? '', file: x.file?.url ? { url: x.file.url, name: x.file.name, type: x.file.type, size: x.file.size } : null },
    files: x.file?.url ? [x.file.url as string] : []
});

/** What is sent, checked against what this person may open. */
const read = async (userId: string, kind: unknown, id: unknown) => {
    if (kind === 'exam' && isPaper(id)) {
        const e = await entryOf(String(id));
        return { kind: 'paper' as const, title: e.title, line: examLine(e.questions, e.minutes, e.marks), sourceId: e.id, pack: null, files: [] };
    }
    if (!valid(id)) throw new ApiError(400, 'Choose what to share');
    if (kind === 'exam') {
        const { title, pack, questions, marks, files } = await ExamEngine.forSharing(id, userId);
        return { kind: 'exam' as const, title, line: examLine(questions, pack.durationMinutes, marks), sourceId: id, pack, files };
    }
    if (kind === 'homework' || kind === 'material') {
        const x: any = kind === 'homework' ? await Homework.findById(id).lean() : await Material.findById(id).lean();
        // Says the same whether it is gone or somebody else's.
        if (!x || !(await inClass(x.classId, userId))) throw new ApiError(404, 'You cannot share this');
        await memberWith(x.institutionId, userId);
        return classWork(kind === 'homework' ? 'homework' : x.kind, x, kind === 'homework' ? x.instructions : x.text);
    }
    if (kind === 'saved') {
        const x: any = await SavedItem.findOne({ _id: id, ownerId: userId }).lean();
        if (!x) throw new ApiError(404, 'You cannot share this');
        return classWork(x.kind, x, x.text);
    }
    throw new ApiError(400, 'Choose what to share');
};

/** The person's own copy of it, or the original if they can open that. Null when they have neither. */
const have = async (item: any, userId: string): Promise<{ screen: string; id: string } | null> => {
    if (item.kind === 'paper') return (await LibraryItem.exists({ userId, paperId: item.sourceId })) ? { screen: 'instructions', id: item.sourceId } : null;
    const either = { $or: [{ _id: item.sourceId }, { sharedFrom: item._id }] };
    if (item.kind === 'exam') {
        const e: any = await Exam.findOne({ ownerId: userId, ...either }).select('status').lean();
        return e ? { screen: e.status === 'draft' ? 'editExam' : 'instructions', id: String(e._id) } : null;
    }
    const mine: any = await SavedItem.findOne({ ownerId: userId, ...either }).select('_id').lean();
    if (mine) return { screen: 'savedItem', id: String(mine._id) };
    const there: any = item.kind === 'homework' ? await Homework.findById(item.sourceId).select('classId').lean() : await Material.findById(item.sourceId).select('classId').lean();
    return there && (await inClass(there.classId, userId)) ? { screen: item.kind === 'homework' ? 'homework' : 'lecture', id: String(there._id) } : null;
};
/** An exam Mindovia took down is not handed on. */
const takenDown = async (item: any) => item.kind === 'exam' && !!(await Exam.exists({ _id: item.sourceId, blocked: true }));

const savedOut = (x: any) => ({
    _id: x._id, kind: x.kind, title: x.title, text: x.text, subject: x.subject, url: x.url, file: fileOut(x.file?.url ? x.file : null), done: !!x.done, createdAt: x.createdAt
});
const mySaved = async (userId: string, id: unknown) => {
    const found: any = valid(id) ? await SavedItem.findOne({ _id: id, ownerId: userId }) : null;
    if (!found) throw new ApiError(404, 'Not found');
    return found;
};

export const Share = {
    /** Freezes a copy to be sent. Nothing points to it yet: whoever calls this sends it, or drops it. */
    async freeze(userId: string, wanted: { kind?: unknown; id?: unknown }) {
        if ((await SharedItem.countDocuments({ by: userId, createdAt: { $gt: new Date(Date.now() - 3600_000) } })) >= SHARES_AN_HOUR) {
            throw new ApiError(429, 'You have shared a lot. Please try again in an hour.');
        }
        const made = await read(userId, wanted?.kind, wanted?.id);
        if (Buffer.byteLength(JSON.stringify(made.pack ?? '')) > MOST_BYTES) throw new ApiError(400, 'This is too big to share');
        return SharedItem.create({ ...made, by: userId });
    },

    /** Removes frozen copies no message and no copy kept for reports points to any more, with files nothing else uses. */
    async drop(itemIds: unknown[]) {
        for (const id of new Set(itemIds.filter(Boolean).map(String))) {
            if ((await ChatMessage.exists({ 'shared.itemId': id })) || (await KeptMessage.exists({ 'shared.itemId': id }))) continue;
            const gone: any = await SharedItem.findByIdAndDelete(id);
            if (gone) await dropFiles(gone.files);
        }
    },

    /** Everything this person could share, for the list in a chat. */
    async mine(userId: string) {
        const classes = await myClassIds(userId);
        const [own, results, papers, homework, materials, saved]: any[][] = await Promise.all([
            Exam.find({ ownerId: userId, blocked: { $ne: true }, totalQuestions: { $gt: 0 } }).sort({ updatedAt: -1 }).limit(MOST_LISTED).lean(),
            ExamResult.find({ userId, setAside: { $ne: true } }).sort({ createdAt: -1 }).limit(MOST_LISTED).populate('examId').lean(),
            Library.mine(userId),
            Homework.find({ classId: { $in: classes } }).sort({ createdAt: -1 }).limit(MOST_LISTED).lean(),
            Material.find({ classId: { $in: classes } }).sort({ createdAt: -1 }).limit(MOST_LISTED).lean(),
            SavedItem.find({ ownerId: userId }).sort({ createdAt: -1 }).limit(MOST_LISTED).lean()
        ]);
        const open = (await myInstitutionIds(userId)).map(String);
        const given = (e: any) => e.status === 'published' && e.visibility === 'institution';
        // Exams of an institution this person has taken, once their results are out.
        const taken = new Map<string, any>(results
            .filter((r) => r.examId && given(r.examId) && !r.examId.blocked && !same(r.examId.ownerId, userId) && (r.published || resultsOut(r.examId)))
            .map((r) => [String(r.examId._id), r.examId]));
        const may = await Promise.all([...own, ...taken.values()].map(async (e) => ({ e, ok: !given(e) || (open.includes(String(e.institutionId)) && (await examOver(e))) })));
        const classWorkRow = (kind: string, x: any) => ({ kind, id: String(x._id), type: kind === 'homework' ? 'homework' : x.kind, title: x.title, line: x.subject });
        return [
            { title: 'Exams', items: may.filter((x) => x.ok).map(({ e }) => ({ kind: 'exam', id: String(e._id), type: 'exam', title: e.title, line: lineOf(e.status === 'draft' && 'Draft', examLine(e.totalQuestions, e.durationMinutes, e.totalMarks)) })) },
            { title: 'Past papers', items: papers.map((p) => ({ kind: 'exam', id: String(p._id), type: 'paper', title: p.title, line: examLine(p.questions, p.durationMinutes, p.marks) })) },
            { title: 'Homework', items: homework.map((h) => classWorkRow('homework', h)) },
            { title: 'Notes and lectures', items: materials.map((m) => classWorkRow('material', m)) },
            { title: 'Saved', items: saved.map((x) => ({ ...classWorkRow('saved', x), type: x.kind })) }
        ].filter((g) => g.items.length);
    },

    /** What a message shares, for someone who can read that message. An exam shows its size, not its questions. */
    async look(ref: SharedRefType, userId: string) {
        const item: any = await SharedItem.findById(ref.itemId).lean();
        if (!item) throw new ApiError(404, 'This is no longer available');
        const [by, mine, removed]: any[] = await Promise.all([User.findById(item.by).select('displayName').lean(), have(item, userId), takenDown(item)]);
        const work = item.kind === 'exam' || item.kind === 'paper' ? null : item.pack;
        return {
            kind: item.kind, title: item.title, line: item.line, by: by?.displayName ?? '', at: item.createdAt,
            sections: item.kind === 'exam' ? item.pack.sections.filter((s: any) => s.questions.length).map((s: any) => ({ title: s.title, questions: s.questions.length })) : [],
            text: work?.text ?? '', subject: work?.subject ?? '', url: work?.url ?? '', file: fileOut(work?.file),
            have: mine, removed: removed && !mine
        };
    },

    /** Makes the person's own copy. Asked twice, it gives the same one. */
    async add(ref: SharedRefType, userId: string): Promise<{ screen: string; id: string }> {
        const item: any = await SharedItem.findById(ref.itemId).lean();
        if (!item) throw new ApiError(404, 'This is no longer available');
        const already = await have(item, userId);
        if (already) return already;
        if (await takenDown(item)) throw new ApiError(403, 'Mindovia removed this exam');
        try {
            if (item.kind === 'paper') await Library.add(userId, item.sourceId);
            else if (item.kind === 'exam') await ExamEngine.unpack({ title: item.title, pack: item.pack }, userId, item._id);
            else {
                await SavedItem.create({
                    ownerId: userId, kind: item.kind, title: item.title, text: item.pack.text, subject: item.pack.subject, url: item.pack.url,
                    file: item.pack.file ?? undefined, sharedFrom: item._id
                });
            }
        } catch (e: any) {
            // Pressed twice at the same moment: the first one counts.
            if (e?.code !== 11000) throw e;
        }
        const made = await have(item, userId);
        if (!made) throw new ApiError(500, 'It could not be added. Please try again.');
        return made;
    },

    /** What was shared, in words, for an admin who reads a report about it. */
    async excerpt(ref?: SharedRefType | null) {
        const item: any = ref?.itemId ? await SharedItem.findById(ref.itemId).select('kind pack').lean() : null;
        if (!item?.pack) return '';
        const said = item.kind === 'exam' ? item.pack.sections.flatMap((s: any) => s.questions.map((q: any) => q.questionText)) : [item.pack.text, item.pack.url, item.pack.file?.name];
        return said.filter(Boolean).join('\n').slice(0, 1500);
    },

    /* ---------- what a person has added ---------- */

    async saved(userId: string) {
        return (await SavedItem.find({ ownerId: userId }).sort({ createdAt: -1 }).limit(500).lean<any[]>()).map(savedOut);
    },
    async savedOne(userId: string, id: unknown) {
        return savedOut(await mySaved(userId, id));
    },
    async setDone(userId: string, id: unknown, done: unknown) {
        const item = await mySaved(userId, id);
        if (item.kind !== 'homework' || typeof done !== 'boolean') throw new ApiError(400, 'Only homework can be marked as done');
        item.done = done;
        await item.save();
        return savedOut(item);
    },
    async unsave(userId: string, id: unknown) {
        const item = await mySaved(userId, id);
        await item.deleteOne();
        await dropFiles([item.file?.url]);
    },
    /** A person's account is erased. */
    async forget(userId: unknown) {
        const all: any[] = await SavedItem.find({ ownerId: userId }).select('file').lean();
        await SavedItem.deleteMany({ ownerId: userId });
        await dropFiles(all.map((x) => x.file?.url));
    }
};
