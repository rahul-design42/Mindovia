import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Class from '../models/Class';
import Material from '../models/Material';
import Homework, { HomeworkSubmission } from '../models/Homework';
import User from '../models/User';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import { memberWith } from '../utils/membership';
import { dropFiles } from '../utils/files';
import { deleteFileByUrl, fileOut, sameFile, storedFile } from '../utils/cloudinary';
import { AttendanceService } from '../services/attendance.service';
import { FeesService } from '../services/fees.service';
import { NotifyService } from '../services/notify.service';

// Teaching tools of a class: its library (notes and lectures) and its homework.
// Who may add to a class: its class teacher, the teacher of one of its subjects, and whoever may run every class.
// Who may read: the class's students, and every teacher of the institution.
// A student hands homework in as text, files or both, and may change it until a teacher has checked it.

const MOST_FILES = 3;
const same = (a: unknown, b: unknown) => String(a) === String(b);
const text = (value: unknown, label: string, max: number, required = false) => {
    const v = String(value ?? '').trim();
    if (required && !v) throw new ApiError(400, `Give ${label}`);
    if (v.length > max) throw new ApiError(400, `${label[0].toUpperCase()}${label.slice(1)} is too long`);
    return v;
};
const link = (value: unknown) => {
    const v = String(value ?? '').trim();
    if (!v) return '';
    if (v.length > 500 || !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(v)) throw new ApiError(400, 'That link does not look right. It should start with https://');
    return v;
};
const filesOf = (req: Request): Express.Multer.File[] => (req.file ? [req.file] : Array.isArray(req.files) ? req.files : []);
/** A handler that takes uploads: if it refuses the request, what was just uploaded is not kept. */
const withFiles = (handler: (req: Request, res: Response) => Promise<void>) =>
    asyncHandler(async (req: Request, res: Response) => {
        try {
            await handler(req, res);
        } catch (e) {
            await Promise.all(filesOf(req).map((f) => deleteFileByUrl(f.path)));
            throw e;
        }
    });

/** Whether this person adds notes, lectures and homework to the class. */
const teachesIn = (cls: any, userId: string, member: any, can: (p: string) => boolean) =>
    member.role !== 'Student' && (can('classes.all') || same(cls.teacherId, userId) || cls.subjects.some((s: any) => same(s.teacherId, userId)));

/** One class, for someone allowed to see its work. */
const openClass = async (classId: unknown, userId: string) => {
    const cls = mongoose.isValidObjectId(String(classId)) ? await Class.findById(classId) : null;
    if (!cls) throw new ApiError(404, 'Class not found');
    const { member, institution, can, viewer } = await memberWith(cls.institutionId, userId);
    const student = member.role === 'Student';
    if (student && !cls.students.some((s: unknown) => same(s, userId))) throw new ApiError(403, 'You are not in this class');
    return { cls, member, student, viewer, teaches: !viewer && institution.status === 'Active' && teachesIn(cls, userId, member, can) };
};
const mustTeach = async (classId: unknown, userId: string) => {
    const found = await openClass(classId, userId);
    if (!found.teaches && !found.viewer) throw new ApiError(403, 'Only a teacher of this class can do this');
    return found;
};
const subjectOf = (cls: any, value: unknown) => {
    const name = String(value ?? '').trim();
    if (!name) return '';
    const found = cls.subjects.find((s: any) => s.name.toLowerCase() === name.toLowerCase());
    if (!found) throw new ApiError(400, 'That subject is not taught in this class');
    return found.name as string;
};

/** The classes of an institution whose work this person sees, optionally narrowed to one. */
const myClasses = async (req: Request) => {
    const { member, institution, can, viewer } = await memberWith(req.query.institutionId, req.user.id);
    const student = member.role === 'Student';
    const all = await Class.find({ institutionId: member.institutionId, ...(student ? { students: req.user.id } : {}) }).sort({ name: 1 });
    const wanted = String(req.query.classId ?? '');
    if (wanted && !all.some((k: any) => same(k._id, wanted))) throw new ApiError(404, 'Class not found');
    const open = institution.status === 'Active' && !viewer;
    const classes = all.map((k: any) => ({
        _id: k._id, name: k.name, subjects: k.subjects.map((s: any) => s.name), teaches: open && teachesIn(k, req.user.id, member, can)
    }));
    return { student, classes, ids: wanted ? [wanted] : all.map((k: any) => k._id), nameOf: (id: unknown) => all.find((k: any) => same(k._id, id))?.name ?? '' };
};

// ── Library ─────────────────────────────────────────────────────────────────

/** Students who belong to a subject (all class students for core, enrolled list for elective). */
const subjectAudience = (cls: any, subjectName: string) => {
    if (!subjectName) return cls.students;
    const sub = cls.subjects.find((s: any) => s.name.toLowerCase() === subjectName.toLowerCase());
    if (sub?.mode === 'elective') return sub.students ?? [];
    return cls.students;
};

export const listMaterials = asyncHandler(async (req: Request, res: Response) => {
    const { classes, ids, nameOf } = await myClasses(req);
    const subjectFilter = String(req.query.subject ?? '').trim();
    const filter: any = { classId: { $in: ids } };
    if (subjectFilter) filter.subject = subjectFilter;
    const list = await Material.find(filter).sort({ createdAt: -1 }).limit(300).populate('createdBy', 'displayName');
    res.status(200).json(new ApiResponse(200, {
        classes,
        items: list.map((m: any) => ({
            _id: m._id, kind: m.kind, title: m.title, text: m.text, subject: m.subject, lectureGroup: m.lectureGroup ?? '', url: m.url, file: fileOut(m.file),
            class: { _id: m.classId, name: nameOf(m.classId) }, by: m.createdBy?.displayName ?? '', createdAt: m.createdAt,
            canRemove: same(m.createdBy?._id, req.user.id) || !!classes.find((k) => same(k._id, m.classId))?.teaches
        }))
    }, 'Library fetched'));
});

export const addMaterial = withFiles(async (req, res) => {
    const { cls } = await mustTeach(req.body.classId, req.user.id);
    const kind = req.body.kind === 'lecture' ? 'lecture' : 'note';
    const url = link(req.body.url);
    const file = storedFile(req.file);
    const words = text(req.body.text, 'the note', 5000);
    if (kind === 'lecture' && (!url || file)) throw new ApiError(400, 'A lecture needs the link to its video');
    if (kind === 'note' && !url && !file && !words) throw new ApiError(400, 'Add a file, a link or some text');
    const subject = subjectOf(cls, req.body.subject);
    const lectureGroup = text(req.body.lectureGroup, 'the lecture group', 80);
    const made = await Material.create({
        institutionId: cls.institutionId, classId: cls._id, kind, title: text(req.body.title, 'a title', 150, true),
        text: words, subject, lectureGroup, url, file, createdBy: req.user.id
    });
    await NotifyService.send(subjectAudience(cls, subject), {
        kind: 'library', title: `New ${kind} in ${subject || cls.name}`, body: made.title, screen: 'lecture', params: { id: String(made._id) }
    });
    res.status(201).json(new ApiResponse(201, { _id: made._id }, 'Added to the library'));
});

export const getMaterial = asyncHandler(async (req: Request, res: Response) => {
    const m: any = mongoose.isValidObjectId(req.params.id) ? await Material.findById(req.params.id).populate('createdBy', 'displayName') : null;
    if (!m) throw new ApiError(404, 'Not found');
    const { cls, teaches, student } = await openClass(m.classId, req.user.id);
    res.status(200).json(new ApiResponse(200, {
        _id: m._id, kind: m.kind, title: m.title, text: m.text, subject: m.subject, lectureGroup: m.lectureGroup ?? '', url: m.url, file: fileOut(m.file),
        class: { _id: cls._id, name: cls.name }, by: m.createdBy?.displayName ?? '', createdAt: m.createdAt,
        canRemove: !student && (teaches || same(m.createdBy?._id, req.user.id))
    }, 'Fetched'));
});

export const removeMaterial = asyncHandler(async (req: Request, res: Response) => {
    const m: any = mongoose.isValidObjectId(req.params.id) ? await Material.findById(req.params.id) : null;
    if (!m) throw new ApiError(404, 'Not found');
    const { teaches, student } = await openClass(m.classId, req.user.id);
    if (student || (!teaches && !same(m.createdBy, req.user.id))) throw new ApiError(403, 'Only a teacher of this class can remove this');
    await m.deleteOne();
    await dropFiles([m.file?.url]);
    res.status(200).json(new ApiResponse(200, null, 'Removed'));
});

// ── Homework ────────────────────────────────────────────────────────────────

/** todo: not handed in, still time. missing: not handed in, time is up. Then submitted, and checked. */
const stateOf = (hw: any, sub: any) => (sub?.checked?.at ? 'checked' : sub ? 'submitted' : hw.dueAt < new Date() ? 'missing' : 'todo');

const readHomework = (req: Request, cls: any, before?: any) => {
    const b = req.body;
    const out: any = {};
    if (!before || b.title !== undefined) out.title = text(b.title, 'a title', 150, true);
    if (!before || b.instructions !== undefined) out.instructions = text(b.instructions, 'the instructions', 5000);
    if (!before || b.subject !== undefined) out.subject = subjectOf(cls, b.subject);
    if (!before || b.dueAt !== undefined) {
        const due = new Date(String(b.dueAt));
        if (Number.isNaN(due.getTime())) throw new ApiError(400, 'Choose when it is due');
        // A new time must still be ahead; an unchanged one may already have passed.
        if (due < new Date() && (!before || due.getTime() !== before.dueAt.getTime())) throw new ApiError(400, 'The time to hand it in must be ahead');
        out.dueAt = due;
    }
    if (!before || b.maxMarks !== undefined) {
        const marks = b.maxMarks === '' || b.maxMarks === undefined ? 0 : Number(b.maxMarks);
        if (!Number.isInteger(marks) || marks < 0 || marks > 1000) throw new ApiError(400, 'Marks are a whole number up to 1000');
        out.maxMarks = marks;
    }
    return out;
};

export const listHomework = asyncHandler(async (req: Request, res: Response) => {
    const { student, classes, ids, nameOf } = await myClasses(req);
    const subjectFilter = String(req.query.subject ?? '').trim();
    const filter: any = { classId: { $in: ids } };
    if (subjectFilter) filter.subject = subjectFilter;
    const list = await Homework.find(filter).sort({ dueAt: -1 }).limit(300);
    const hwIds = list.map((h: any) => h._id);
    const subs = await HomeworkSubmission.find({ homeworkId: { $in: hwIds }, ...(student ? { studentId: req.user.id } : {}) }).select('homeworkId studentId late checked');
    const sizes = student ? [] : await Class.find({ _id: { $in: ids } }).select('students');
    res.status(200).json(new ApiResponse(200, {
        classes,
        items: list.map((h: any) => {
            const mine = subs.filter((s: any) => same(s.homeworkId, h._id));
            const base = { _id: h._id, title: h.title, subject: h.subject, dueAt: h.dueAt, maxMarks: h.maxMarks, class: { _id: h.classId, name: nameOf(h.classId) } };
            if (student) return { ...base, state: stateOf(h, mine[0]), late: !!mine[0]?.late, marks: mine[0]?.checked?.marks ?? null };
            // Only those still in the class are counted.
            const inClass = (sizes.find((k: any) => same(k._id, h.classId))?.students ?? []).map(String);
            const handed = mine.filter((s: any) => inClass.includes(String(s.studentId)));
            return { ...base, students: inClass.length, handedIn: handed.length, toCheck: handed.filter((s: any) => !s.checked?.at).length };
        })
    }, 'Homework fetched'));
});

export const addHomework = withFiles(async (req, res) => {
    const { cls } = await mustTeach(req.body.classId, req.user.id);
    const made = await Homework.create({
        ...readHomework(req, cls), institutionId: cls.institutionId, classId: cls._id, file: storedFile(req.file), createdBy: req.user.id
    });
    await NotifyService.send(subjectAudience(cls, made.subject), {
        kind: 'homework', title: `Homework in ${made.subject || cls.name}`, body: made.title, screen: 'homework', params: { id: String(made._id) }
    });
    res.status(201).json(new ApiResponse(201, { _id: made._id }, 'Homework given'));
});

const findHomework = async (id: string) => {
    const hw: any = mongoose.isValidObjectId(id) ? await Homework.findById(id) : null;
    if (!hw) throw new ApiError(404, 'Homework not found');
    return hw;
};
const submissionOut = (s: any) =>
    s ? {
        text: s.text, files: s.files.map(fileOut), submittedAt: s.submittedAt, late: s.late,
        checked: s.checked?.at ? { marks: s.checked.marks ?? null, remark: s.checked.remark ?? '', at: s.checked.at } : null
    } : null;

export const getHomework = asyncHandler(async (req: Request, res: Response) => {
    const hw = await findHomework(req.params.id);
    const { cls, student, teaches } = await openClass(hw.classId, req.user.id);
    const by: any = await User.findById(hw.createdBy).select('displayName');
    const out: any = {
        _id: hw._id, title: hw.title, instructions: hw.instructions, subject: hw.subject, dueAt: hw.dueAt, maxMarks: hw.maxMarks, file: fileOut(hw.file),
        class: { _id: cls._id, name: cls.name, subjects: cls.subjects.map((s: any) => s.name) }, by: by?.displayName ?? '', createdAt: hw.createdAt, teaches
    };
    if (student) {
        const mine = await HomeworkSubmission.findOne({ homeworkId: hw._id, studentId: req.user.id });
        out.state = stateOf(hw, mine);
        out.my = submissionOut(mine);
    } else {
        const [people, subs] = await Promise.all([
            User.find({ _id: { $in: cls.students } }).select('displayName avatar'),
            HomeworkSubmission.find({ homeworkId: hw._id }).select('studentId submittedAt late checked')
        ]);
        // Work waiting to be checked first, then by name.
        const order = ['submitted', 'missing', 'todo', 'checked'];
        out.students = people.map((p: any) => {
            const s: any = subs.find((x: any) => same(x.studentId, p._id));
            return { _id: p._id, displayName: p.displayName, avatar: p.avatar, state: stateOf(hw, s), late: !!s?.late, submittedAt: s?.submittedAt ?? null, marks: s?.checked?.marks ?? null };
        }).sort((a: any, b: any) => order.indexOf(a.state) - order.indexOf(b.state) || a.displayName.localeCompare(b.displayName));
    }
    res.status(200).json(new ApiResponse(200, out, 'Homework fetched'));
});

export const updateHomework = withFiles(async (req, res) => {
    const hw = await findHomework(req.params.id);
    const { cls } = await mustTeach(hw.classId, req.user.id);
    const change = readHomework(req, cls, hw);
    const old = hw.file?.url;
    const fresh = storedFile(req.file);
    if (fresh) change.file = fresh;
    else if (String(req.body.removeFile) === 'true') change.file = undefined;
    // Marks already given must still fit.
    if (change.maxMarks !== undefined && change.maxMarks !== hw.maxMarks) {
        const top: any = await HomeworkSubmission.findOne({ homeworkId: hw._id, 'checked.marks': { $gt: change.maxMarks } });
        if (change.maxMarks === 0 ? await HomeworkSubmission.exists({ homeworkId: hw._id, 'checked.marks': { $ne: null } }) : top) {
            throw new ApiError(400, 'Some work is already marked out of more than that');
        }
    }
    Object.assign(hw, change);
    if (fresh || String(req.body.removeFile) === 'true') hw.markModified('file');
    await hw.save();
    if (old && old !== hw.file?.url) await dropFiles([old]);
    res.status(200).json(new ApiResponse(200, { _id: hw._id }, 'Homework changed'));
});

const dropHomework = async (list: any[]) => {
    const ids = list.map((h) => h._id);
    const subs = await HomeworkSubmission.find({ homeworkId: { $in: ids } }).select('files');
    await HomeworkSubmission.deleteMany({ homeworkId: { $in: ids } });
    await Homework.deleteMany({ _id: { $in: ids } });
    await dropFiles(list.map((h) => h.file?.url));
    await Promise.all(subs.flatMap((s: any) => s.files.map((f: any) => deleteFileByUrl(f.url))));
};

export const removeHomework = asyncHandler(async (req: Request, res: Response) => {
    const hw = await findHomework(req.params.id);
    await mustTeach(hw.classId, req.user.id);
    await dropHomework([hw]);
    res.status(200).json(new ApiResponse(200, null, 'Homework removed'));
});

/** A person's account is erased: what they handed in goes, with its files. */
export const forgetHandedIn = async (studentId: unknown) => {
    const subs: any[] = await HomeworkSubmission.find({ studentId }).select('files');
    await Promise.all(subs.flatMap((s) => s.files.map((f: any) => deleteFileByUrl(f.url))));
    await HomeworkSubmission.deleteMany({ studentId });
};

/** When a class is deleted, its library, homework, attendance and unpaid fees go with it. */
export const removeClassWork = async (classId: unknown) => {
    const materials = await Material.find({ classId }).select('file');
    await Material.deleteMany({ classId });
    await dropFiles(materials.map((m: any) => m.file?.url));
    await dropHomework(await Homework.find({ classId }));
    await AttendanceService.removeClass(classId);
    await FeesService.removeClass(classId);
};

/** A student hands in, or changes, their work. Body: text, keep (addresses of earlier files to keep), files. */
export const handIn = withFiles(async (req, res) => {
    const hw = await findHomework(req.params.id);
    const { student } = await openClass(hw.classId, req.user.id);
    if (!student) throw new ApiError(403, 'Only students of the class hand in homework');
    const before: any = await HomeworkSubmission.findOne({ homeworkId: hw._id, studentId: req.user.id });
    if (before?.checked?.at) throw new ApiError(400, 'This has been checked already');
    const keep = ([] as unknown[]).concat(req.body.keep ?? []).map(String);
    const kept = (before?.files ?? []).filter((f: any) => keep.some((k) => sameFile(k, f.url)));
    const files = [...kept.map((f: any) => ({ url: f.url, name: f.name, type: f.type, size: f.size })), ...filesOf(req).map((f) => storedFile(f))];
    if (files.length > MOST_FILES) throw new ApiError(400, `At most ${MOST_FILES} files`);
    const words = text(req.body.text, 'your answer', 5000);
    if (!words && !files.length) throw new ApiError(400, 'Write your answer or add a file');
    const now = new Date();
    const saved = await HomeworkSubmission.findOneAndUpdate(
        { homeworkId: hw._id, studentId: req.user.id },
        { $set: { text: words, files, submittedAt: now, late: now > hw.dueAt } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    const gone = (before?.files ?? []).filter((f: any) => !keep.some((k) => sameFile(k, f.url)));
    await Promise.all(gone.map((f: any) => deleteFileByUrl(f.url)));
    res.status(200).json(new ApiResponse(200, submissionOut(saved), 'Handed in'));
});

const findSubmission = async (req: Request) => {
    const hw = await findHomework(req.params.id);
    const found = await mustTeach(hw.classId, req.user.id);
    const sub: any = mongoose.isValidObjectId(req.params.studentId)
        ? await HomeworkSubmission.findOne({ homeworkId: hw._id, studentId: req.params.studentId })
        : null;
    return { hw, sub, ...found };
};

export const getSubmission = asyncHandler(async (req: Request, res: Response) => {
    const { hw, sub, cls } = await findSubmission(req);
    const student: any = mongoose.isValidObjectId(req.params.studentId) ? await User.findById(req.params.studentId).select('displayName avatar') : null;
    if (!student || !cls.students.some((s: unknown) => same(s, student._id))) throw new ApiError(404, 'Student not found');
    res.status(200).json(new ApiResponse(200, {
        homework: { _id: hw._id, title: hw.title, dueAt: hw.dueAt, maxMarks: hw.maxMarks },
        student: { _id: student._id, displayName: student.displayName, avatar: student.avatar },
        state: stateOf(hw, sub), submission: submissionOut(sub)
    }, 'Fetched'));
});

/** A teacher checks one student's work: marks (when the homework has them) and a remark. `undo` gives it back to be redone. */
export const check = asyncHandler(async (req: Request, res: Response) => {
    const { hw, sub } = await findSubmission(req);
    if (!sub) throw new ApiError(400, 'Nothing has been handed in yet');
    if (req.body.undo === true) sub.checked = undefined;
    else {
        let marks: number | null = null;
        if (hw.maxMarks > 0) {
            marks = Number(req.body.marks);
            if (req.body.marks === '' || req.body.marks === null || req.body.marks === undefined || Number.isNaN(marks) || marks < 0 || marks > hw.maxMarks || Math.round(marks * 2) !== marks * 2) {
                throw new ApiError(400, `Give marks from 0 to ${hw.maxMarks}`);
            }
        }
        sub.checked = { marks, remark: text(req.body.remark, 'the remark', 1000), by: req.user.id, at: new Date() };
    }
    await sub.save();
    await NotifyService.send([sub.studentId], {
        kind: 'homework', title: req.body.undo === true ? 'Homework given back to redo' : 'Homework checked', body: hw.title,
        screen: 'homework', params: { id: String(hw._id) }
    });
    res.status(200).json(new ApiResponse(200, submissionOut(sub), req.body.undo === true ? 'Given back' : 'Checked'));
});

/**
 * For the Homework tile of an institution's front page.
 * A student: homework of their classes not handed in, whose time is not up.
 * A teacher: work handed in, not yet checked, for homework they gave.
 */
export const homeworkCounts = async (institutionId: unknown, userId: string, role?: string) => {
    if (!role) return {};
    if (role === 'Student') {
        const classes = await Class.find({ institutionId, students: userId }).distinct('_id');
        const open = await Homework.find({ classId: { $in: classes }, dueAt: { $gt: new Date() } }).distinct('_id');
        const done = await HomeworkSubmission.countDocuments({ homeworkId: { $in: open }, studentId: userId });
        return { homeworkToDo: open.length - done };
    }
    const mine = await Homework.find({ institutionId, createdBy: userId }).distinct('_id');
    return { homeworkToCheck: mine.length ? await HomeworkSubmission.countDocuments({ homeworkId: { $in: mine }, 'checked.at': { $exists: false } }) : 0 };
};
