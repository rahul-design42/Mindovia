import { Request, Response } from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import Class from '../models/Class';
import InstitutionMember from '../models/InstitutionMember';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import { memberWith, STAFF } from '../utils/membership';
import { InstitutionService } from '../services/institution.service';
import { removeClassWork } from './teaching.controller';
import { NotifyService } from '../services/notify.service';

// A class is a group of an institution's students with one teacher.
// It may also list its subjects, each taught by the class teacher or another teacher of the institution.
// Whoever may run every class manages them all; a teacher manages the classes they teach.
// A student gets into a class in one of three ways, set per class: staff add them (closed), they use the
// class code (code), or they join by themselves (open). Students see the institution's classes unless it hides them.

const text = (value: unknown, label: string, max: number, required = false) => {
    const v = String(value ?? '').trim();
    if (required && !v) throw new ApiError(400, `Give the class a ${label}`);
    if (v.length > max) throw new ApiError(400, `The ${label} is too long`);
    return v;
};
const MOST_SUBJECTS = 30;
const readJoining = (value: unknown) => (['closed', 'code', 'open'].includes(String(value)) ? (String(value) as 'closed' | 'code' | 'open') : undefined);
const person = (u: any) => (u ? { _id: u._id, displayName: u.displayName, avatar: u.avatar } : null);
const same = (a: unknown, b: unknown) => String(a) === String(b);

/** The class, the caller's membership, and whether the caller may change the class. */
const open = async (id: string, userId: string) => {
    if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Class not found');
    const cls = await Class.findById(id);
    if (!cls) throw new ApiError(404, 'Class not found');
    const { member, can, viewer } = await memberWith(cls.institutionId, userId);
    const admin = can('classes.all') && !viewer;
    const manages = admin || (member.role !== 'Student' && !viewer && same(cls.teacherId, userId));
    if (member.role === 'Student' && !cls.students.some((s) => same(s, userId))) throw new ApiError(403, 'You are not in this class');
    return { cls, admin, manages, member, can, viewer };
};
const mustManage = async (id: string, userId: string) => {
    const found = await open(id, userId);
    if (!found.manages) throw new ApiError(403, 'Only the class teacher or an admin can change this class');
    return found;
};
/** Checks that a person teaches (or runs) the institution, so they can be given a class. */
const teacherIn = async (institutionId: unknown, userId: unknown) => {
    if (!mongoose.isValidObjectId(String(userId))) throw new ApiError(400, 'Choose a teacher');
    const m = await InstitutionMember.findOne({ institutionId, userId, status: 'Active', role: { $in: STAFF } });
    if (!m) throw new ApiError(400, 'That person does not teach here');
    return m.userId;
};

export const createClass = asyncHandler(async (req: Request, res: Response) => {
    const { institutionId } = req.body;
    const { can } = await memberWith(institutionId, req.user.id, 'classes.create', true);
    // A teacher opens their own class; someone who runs every class may give it to any teacher.
    const teacherId = can('classes.all') && req.body.teacherId ? await teacherIn(institutionId, req.body.teacherId) : req.user.id;
    const attendanceBy = req.body.attendanceBy === 'subject' ? 'subject' : req.body.attendanceBy === 'class' ? 'class' : undefined;
    const cls = await Class.create({
        name: text(req.body.name, 'name', 80, true),
        section: text(req.body.section, 'note', 80),
        institutionId,
        teacherId,
        inviteLink: crypto.randomBytes(8).toString('hex'),
        joining: readJoining(req.body.joining) ?? 'closed',
        ...(attendanceBy ? { attendanceBy } : {}),
        classCode: await InstitutionService.generateUniqueJoinCode('S'),
        students: []
    });
    res.status(201).json(new ApiResponse(201, { _id: cls._id }, 'Class created'));
});

export const getClasses = asyncHandler(async (req: Request, res: Response) => {
    const { member, institution } = await memberWith(req.query.institutionId, req.user.id);
    const filter: any = { institutionId: member.institutionId };
    const student = member.role === 'Student';
    if (student && institution.settings?.showClasses === false) filter.students = req.user.id;
    const classes = await Class.find(filter).sort({ name: 1 }).populate('teacherId', 'displayName avatar');
    res.status(200).json(new ApiResponse(200, classes.map((c: any) => ({
        _id: c._id, name: c.name, section: c.section ?? '', teacher: person(c.teacherId), students: c.students.length + (c.guestStudents?.length ?? 0),
        mine: same(c.teacherId?._id, req.user.id), subjects: c.subjects.length,
        // For a student: whether they are in it, and if not, how they could get in.
        joined: student ? c.students.some((x: any) => same(x, req.user.id)) : undefined, joining: c.joining ?? 'closed',
        // The subjects the caller teaches in a class that is not their own.
        teaches: c.subjects.filter((s: any) => same(s.teacherId, req.user.id)).map((s: any) => s.name)
    })), 'Classes fetched'));
});

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const DEFAULT_PERIODS = ['Period 1', 'Period 2', 'Period 3', 'Period 4', 'Period 5', 'Period 6'];
const normalizeTimetable = (tt: any) => {
    const periods: string[] = Array.isArray(tt?.periods) && tt.periods.length
        ? tt.periods.map((p: any) => String(p ?? '').trim() || 'Period').slice(0, 16)
        : [...DEFAULT_PERIODS];
    const byDay = new Map<string, any>((Array.isArray(tt?.days) ? tt.days : []).map((d: any) => [String(d?.day), d]));
    const days = DAYS.map((day) => {
        const found = byDay.get(day);
        const holiday = found ? !!found.holiday : day === 'Sun';
        const rawCells: any[] = Array.isArray(found?.cells) ? found.cells : [];
        const cells = periods.map((_, i) => String(rawCells[i] ?? '').trim());
        return { day, holiday, cells };
    });
    const merges = sanitizeMerges(tt?.merges, days, periods.length);
    const colors = sanitizeColors(tt?.colors, days.length, periods.length);
    return { periods, days, merges, colors };
};

const sanitizeMerges = (raw: any, days: { holiday: boolean }[], cols: number) => {
    if (!Array.isArray(raw)) return [] as { row: number; col: number; rowSpan: number; colSpan: number }[];
    const used = new Set<string>();
    const out: { row: number; col: number; rowSpan: number; colSpan: number }[] = [];
    for (const m of raw) {
        const row = Number(m?.row);
        const col = Number(m?.col);
        const rowSpan = Number(m?.rowSpan);
        const colSpan = Number(m?.colSpan);
        if (!Number.isInteger(row) || !Number.isInteger(col) || !Number.isInteger(rowSpan) || !Number.isInteger(colSpan)) continue;
        if (row < 0 || col < 0 || rowSpan < 1 || colSpan < 1 || row + rowSpan > days.length || col + colSpan > cols) continue;
        if (rowSpan === 1 && colSpan === 1) continue;
        let ok = true;
        for (let r = row; r < row + rowSpan && ok; r++) {
            if (days[r]?.holiday) ok = false;
            for (let c = col; c < col + colSpan && ok; c++) {
                if (used.has(`${r}:${c}`)) ok = false;
            }
        }
        if (!ok) continue;
        for (let r = row; r < row + rowSpan; r++) {
            for (let c = col; c < col + colSpan; c++) used.add(`${r}:${c}`);
        }
        out.push({ row, col, rowSpan, colSpan });
    }
    return out;
};

const sanitizeColors = (raw: any, rows: number, cols: number): Record<string, string> => {
    const out: Record<string, string> = {};
    if (!raw || typeof raw !== 'object') return out;
    const entries: [string, unknown][] = raw instanceof Map ? Array.from(raw.entries()) : Object.entries(raw);
    for (const [k, v] of entries) {
        if (!/^\d+:\d+$/.test(k)) continue;
        const [r, c] = k.split(':').map(Number);
        if (r < 0 || c < 0 || r >= rows || c >= cols) continue;
        if (typeof v !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(v)) continue;
        out[k] = v.toUpperCase();
    }
    return out;
};

export const getClassById = asyncHandler(async (req: Request, res: Response) => {
    const { cls, admin, manages, member, can, viewer } = await open(req.params.id, req.user.id);
    if (manages && !cls.classCode) {
        cls.classCode = await InstitutionService.generateUniqueJoinCode('S');
        await cls.save();
    }
    await cls.populate([
        { path: 'teacherId', select: 'displayName avatar' }, { path: 'students', select: 'displayName avatar' },
        { path: 'subjects.teacherId', select: 'displayName avatar' }
    ]);
    const c: any = cls;
    const isStudent = member.role === 'Student';
    const seesAllSubjects = manages || admin;
    const visibleSubjects = c.subjects.filter((s: any) => {
        if (seesAllSubjects) return true;
        if (isStudent) return (s.mode ?? 'core') !== 'elective' || (s.students ?? []).some((sid: unknown) => same(sid, req.user.id));
        // Other teachers only see subjects they actually teach.
        return same(s.teacherId?._id ?? s.teacherId, req.user.id);
    });
    res.status(200).json(new ApiResponse(200, {
        _id: c._id, institutionId: c.institutionId, name: c.name, section: c.section ?? '', teacher: person(c.teacherId),
        students: c.students.filter(Boolean).map(person).sort((a: any, b: any) => a.displayName.localeCompare(b.displayName)),
        guestStudents: (c.guestStudents ?? []).map((g: any) => ({ _id: g._id, displayName: g.name, guest: true })).sort((a: any, b: any) => a.displayName.localeCompare(b.displayName)),
        subjects: visibleSubjects.map((s: any) => ({
            _id: s._id, name: s.name, teacher: person(s.teacherId),
            mode: s.mode === 'elective' ? 'elective' : 'core',
            students: (s.students ?? []).map(String),
            attendanceDelegates: (s.attendanceDelegates ?? []).map(String),
            teaches: !isStudent && !viewer && (manages || same(s.teacherId?._id, req.user.id)),
            canTakeAttendance: !viewer && (manages || can('attendance.manage') || same(s.teacherId?._id, req.user.id) || (s.attendanceDelegates ?? []).some((d: unknown) => same(d, req.user.id))),
            enrolled: !isStudent || (s.mode ?? 'core') !== 'elective' || (s.students ?? []).some((sid: unknown) => same(sid, req.user.id))
        })),
        joining: c.joining ?? 'closed',
        attendanceBy: c.attendanceBy === 'subject' ? 'subject' : 'class',
        timetable: normalizeTimetable(c.timetable),
        classCode: manages || viewer ? c.classCode : undefined,
        // A student may walk out of a class they could walk into.
        canLeave: isStudent && (c.joining ?? 'closed') !== 'closed',
        manages, admin, attendance: !isStudent && (manages || can('attendance.manage') || c.subjects.some((s: any) => same(s.teacherId?._id, req.user.id)))
    }, 'Class fetched'));
});

export const updateClass = asyncHandler(async (req: Request, res: Response) => {
    const { cls, admin } = await mustManage(req.params.id, req.user.id);
    if (req.body.name !== undefined) cls.name = text(req.body.name, 'name', 80, true);
    if (req.body.section !== undefined) cls.section = text(req.body.section, 'note', 80);
    if (req.body.joining !== undefined) {
        const joining = readJoining(req.body.joining);
        if (!joining) throw new ApiError(400, 'Choose how students join this class');
        cls.joining = joining;
        if (!cls.classCode) cls.classCode = await InstitutionService.generateUniqueJoinCode('S');
    }
    if (req.body.attendanceBy !== undefined) {
        if (!['class', 'subject'].includes(String(req.body.attendanceBy))) throw new ApiError(400, 'Choose complete class or per subject attendance');
        const current = cls.attendanceBy === 'subject' ? 'subject' : cls.attendanceBy === 'class' ? 'class' : undefined;
        if (current && current !== req.body.attendanceBy) {
            throw new ApiError(400, 'Attendance mode cannot be changed after the class is created');
        }
        cls.attendanceBy = req.body.attendanceBy;
    }
    await cls.save();
    res.status(200).json(new ApiResponse(200, { classCode: cls.classCode, attendanceBy: cls.attendanceBy }, 'Class saved'));
});

/** Sets who is in the class. Only the institution's own students can be put in one. */
export const setStudents = asyncHandler(async (req: Request, res: Response) => {
    const { cls } = await mustManage(req.params.id, req.user.id);
    const ids = req.body.studentIds;
    if (!Array.isArray(ids) || ids.some((i) => !mongoose.isValidObjectId(String(i)))) throw new ApiError(400, 'Choose the students');
    const wanted = [...new Set(ids.map(String))];
    const members = await InstitutionMember.find({ institutionId: cls.institutionId, userId: { $in: wanted }, role: 'Student', status: 'Active' }).select('userId');
    if (members.length !== wanted.length) throw new ApiError(400, 'Only students of this institution can be added');
    const before = cls.students.map(String);
    cls.students = members.map((m: any) => m.userId);
    const keep = new Set(wanted);
    for (const s of cls.subjects as any[]) {
        if (Array.isArray(s.students)) s.students = s.students.filter((sid: unknown) => keep.has(String(sid)));
        if (Array.isArray(s.attendanceDelegates)) s.attendanceDelegates = s.attendanceDelegates.filter((sid: unknown) => keep.has(String(sid)));
    }
    await cls.save();
    await NotifyService.send(wanted.filter((id) => !before.includes(id)), {
        kind: 'class', title: `You were added to ${cls.name}`, screen: 'classDetail', params: { id: String(cls._id) }
    });
    res.status(200).json(new ApiResponse(200, { students: cls.students.length }, 'Students saved'));
});

/* ---------- students joining by themselves ---------- */

/** A new class code. The old one stops working. */
export const newCode = asyncHandler(async (req: Request, res: Response) => {
    const { cls } = await mustManage(req.params.id, req.user.id);
    cls.classCode = await InstitutionService.generateUniqueJoinCode('S');
    await cls.save();
    res.status(200).json(new ApiResponse(200, { classCode: cls.classCode }, 'New code made'));
});

/** A student of the institution joins an open class. A class with a code is joined with the code, like an institution. */
export const joinClass = asyncHandler(async (req: Request, res: Response) => {
    const cls = mongoose.isValidObjectId(req.params.id) ? await Class.findById(req.params.id) : null;
    if (!cls) throw new ApiError(404, 'Class not found');
    const { member } = await memberWith(cls.institutionId, req.user.id, undefined, true);
    if (member.role !== 'Student') throw new ApiError(400, 'Only students join a class');
    if ((cls.joining ?? 'closed') === 'code') throw new ApiError(403, 'This class needs its code');
    if ((cls.joining ?? 'closed') !== 'open') throw new ApiError(403, 'The teacher adds students to this class');
    await Class.updateOne({ _id: cls._id }, { $addToSet: { students: req.user.id } });
    res.status(200).json(new ApiResponse(200, null, 'You joined the class'));
});

export const leaveClass = asyncHandler(async (req: Request, res: Response) => {
    const { cls, member } = await open(req.params.id, req.user.id);
    if (member.role !== 'Student') throw new ApiError(400, 'Only students leave a class');
    if ((cls.joining ?? 'closed') === 'closed') throw new ApiError(403, 'Ask your teacher to take you out of this class');
    await Class.updateOne(
        { _id: cls._id },
        { $pull: { students: req.user.id, 'subjects.$[].students': req.user.id, 'subjects.$[].attendanceDelegates': req.user.id } }
    );
    res.status(200).json(new ApiResponse(200, null, 'You left the class'));
});

/* ---------- subjects ---------- */

const subjectName = (cls: any, value: unknown, except?: unknown) => {
    const name = String(value ?? '').trim();
    if (!name) throw new ApiError(400, 'Give the subject a name');
    if (name.length > 60) throw new ApiError(400, 'The name is too long');
    if (cls.subjects.some((s: any) => !same(s._id, except) && s.name.toLowerCase() === name.toLowerCase())) throw new ApiError(400, 'This class already has that subject');
    return name;
};

/** Adds a subject. Without a teacher it is taught by the class teacher. */
export const addSubject = asyncHandler(async (req: Request, res: Response) => {
    const { cls } = await mustManage(req.params.id, req.user.id);
    if (cls.subjects.length >= MOST_SUBJECTS) throw new ApiError(400, `A class can have ${MOST_SUBJECTS} subjects`);
    const teacherId = req.body.teacherId ? await teacherIn(cls.institutionId, req.body.teacherId) : cls.teacherId;
    const mode = req.body.mode === 'elective' ? 'elective' : 'core';
    cls.subjects.push({ name: subjectName(cls, req.body.name), teacherId, mode, students: [] } as any);
    await cls.save();
    res.status(201).json(new ApiResponse(201, { _id: cls.subjects[cls.subjects.length - 1]._id }, 'Subject added'));
});

export const updateSubject = asyncHandler(async (req: Request, res: Response) => {
    const { cls } = await mustManage(req.params.id, req.user.id);
    const subject = cls.subjects.find((s) => same(s._id, req.params.subjectId));
    if (!subject) throw new ApiError(404, 'Subject not found');
    if (req.body.name !== undefined) subject.name = subjectName(cls, req.body.name, subject._id);
    if (req.body.teacherId !== undefined) subject.teacherId = await teacherIn(cls.institutionId, req.body.teacherId);
    if (req.body.mode !== undefined) {
        if (!['core', 'elective'].includes(String(req.body.mode))) throw new ApiError(400, 'Choose core or elective');
        subject.mode = req.body.mode;
    }
    await cls.save();
    res.status(200).json(new ApiResponse(200, null, 'Subject saved'));
});

/** Sets which class students take an elective subject. Allowed for class manager or the subject's assigned teacher. */
export const setSubjectStudents = asyncHandler(async (req: Request, res: Response) => {
    const found = await open(req.params.id, req.user.id);
    const { cls, manages, member, viewer } = found;
    const subject = cls.subjects.find((s) => same(s._id, req.params.subjectId));
    if (!subject) throw new ApiError(404, 'Subject not found');
    const isSubjectTeacher = member.role !== 'Student' && !viewer && same(subject.teacherId, req.user.id);
    if (!manages && !isSubjectTeacher) throw new ApiError(403, 'Only the owner, teacher, or assigned person can manage subject students');
    const ids = req.body.studentIds;
    if (!Array.isArray(ids) || ids.some((i) => !mongoose.isValidObjectId(String(i)))) throw new ApiError(400, 'Choose the students');
    const allowed = new Set([
        ...cls.students.map(String),
        ...(cls.guestStudents ?? []).map((g: any) => String(g._id))
    ]);
    const picked = [...new Set(ids.map(String))].filter((id) => allowed.has(id));
    const pickedSet = new Set(picked);
    subject.mode = 'elective';
    subject.students = picked as any;
    if (Array.isArray(subject.attendanceDelegates)) {
        subject.attendanceDelegates = subject.attendanceDelegates.filter((sid: unknown) => pickedSet.has(String(sid))) as any;
    }
    await cls.save();
    res.status(200).json(new ApiResponse(200, { students: picked.length }, 'Subject students saved'));
});

/** Assigns up to 2 students to take attendance for this subject. */
export const setAttendanceDelegates = asyncHandler(async (req: Request, res: Response) => {
    const found = await open(req.params.id, req.user.id);
    const { cls, manages, member, viewer } = found;
    const subject = cls.subjects.find((s) => same(s._id, req.params.subjectId));
    if (!subject) throw new ApiError(404, 'Subject not found');
    const isSubjectTeacher = member.role !== 'Student' && !viewer && same(subject.teacherId, req.user.id);
    if (!manages && !isSubjectTeacher) throw new ApiError(403, 'Only the owner, teacher, or assigned person can assign attendance takers');
    const ids = req.body.studentIds;
    if (!Array.isArray(ids) || ids.some((i) => !mongoose.isValidObjectId(String(i)))) throw new ApiError(400, 'Choose the students');
    const unique = [...new Set(ids.map(String))];
    if (unique.length > 2) throw new ApiError(400, 'At most 2 students can be assigned to take attendance');
    const allowed = subject.mode === 'elective'
        ? new Set((subject.students ?? []).map(String).filter((id: string) => cls.students.some((s) => same(s, id))))
        : new Set(cls.students.map(String));
    const picked = unique.filter((id) => allowed.has(id));
    if (picked.length !== unique.length) {
        throw new ApiError(400, subject.mode === 'elective' ? 'Only students in this subject can take its attendance' : 'Only students in this class can take its attendance');
    }
    subject.attendanceDelegates = picked as any;
    await cls.save();
    res.status(200).json(new ApiResponse(200, { attendanceDelegates: picked }, 'Attendance takers saved'));
});

export const removeSubject = asyncHandler(async (req: Request, res: Response) => {
    const { cls } = await mustManage(req.params.id, req.user.id);
    const subject = cls.subjects.find((s) => same(s._id, req.params.subjectId));
    if (!subject) throw new ApiError(404, 'Subject not found');
    cls.subjects.pull(subject._id);
    await cls.save();
    res.status(200).json(new ApiResponse(200, null, 'Subject removed'));
});

/** Adds a student to the class by name only (no account/profile required). */
export const addGuestStudent = asyncHandler(async (req: Request, res: Response) => {
    const { cls } = await mustManage(req.params.id, req.user.id);
    const name = String(req.body.name ?? '').trim();
    if (!name) throw new ApiError(400, 'Enter the student name');
    if (name.length > 80) throw new ApiError(400, 'The name is too long');
    cls.guestStudents ??= [] as any;
    if (cls.guestStudents!.length >= 500) throw new ApiError(400, 'Maximum 500 name-only students per class');
    cls.guestStudents!.push({ name } as any);
    await cls.save();
    const added = cls.guestStudents![cls.guestStudents!.length - 1];
    res.status(201).json(new ApiResponse(201, { _id: added._id, displayName: added.name, guest: true }, 'Student added'));
});

export const removeGuestStudent = asyncHandler(async (req: Request, res: Response) => {
    const { cls } = await mustManage(req.params.id, req.user.id);
    const found = (cls.guestStudents ?? []).find((g: any) => same(g._id, req.params.guestId));
    if (!found) throw new ApiError(404, 'Student not found');
    cls.guestStudents!.pull(found._id);
    for (const s of cls.subjects as any[]) {
        if (Array.isArray(s.students)) s.students = s.students.filter((sid: unknown) => !same(sid, found._id));
        if (Array.isArray(s.attendanceDelegates)) s.attendanceDelegates = s.attendanceDelegates.filter((sid: unknown) => !same(sid, found._id));
    }
    await cls.save();
    res.status(200).json(new ApiResponse(200, null, 'Student removed'));
});

export const updateTimetable = asyncHandler(async (req: Request, res: Response) => {
    const { cls } = await mustManage(req.params.id, req.user.id);
    const rawPeriods = req.body?.periods;
    const rawDays = req.body?.days;
    if (!Array.isArray(rawPeriods) || rawPeriods.length < 1 || rawPeriods.length > 16) {
        throw new ApiError(400, 'Add between 1 and 16 periods');
    }
    const periods = rawPeriods.map((p: any, i: number) => {
        const label = String(p ?? '').trim();
        if (label.length > 80) throw new ApiError(400, 'Period label is too long');
        return label || `Period ${i + 1}`;
    });
    const byDay = new Map<string, any>((Array.isArray(rawDays) ? rawDays : []).map((d: any) => [String(d?.day), d]));
    const days = DAYS.map((day) => {
        const found = byDay.get(day);
        const holiday = found ? !!found.holiday : day === 'Sun';
        const rawCells: any[] = Array.isArray(found?.cells) ? found.cells : [];
        const cells = periods.map((_, i) => {
            const v = String(rawCells[i] ?? '').trim();
            if (v.length > 120) throw new ApiError(400, 'Cell text is too long');
            return v;
        });
        return { day, holiday, cells };
    });
    const merges = sanitizeMerges(req.body?.merges, days, periods.length);
    const colors = sanitizeColors(req.body?.colors, days.length, periods.length);
    cls.timetable = { periods, days, merges, colors } as any;
    await cls.save();
    res.status(200).json(new ApiResponse(200, { periods, days, merges, colors }, 'Timetable saved'));
});

export const deleteClass = asyncHandler(async (req: Request, res: Response) => {
    const { cls } = await mustManage(req.params.id, req.user.id);
    await cls.deleteOne();
    await removeClassWork(cls._id);
    res.status(200).json(new ApiResponse(200, null, 'Class deleted'));
});
