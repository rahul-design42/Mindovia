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
    const cls = await Class.create({
        name: text(req.body.name, 'name', 80, true),
        section: text(req.body.section, 'note', 80),
        institutionId,
        teacherId,
        inviteLink: crypto.randomBytes(8).toString('hex'),
        joining: readJoining(req.body.joining) ?? 'closed',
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
        _id: c._id, name: c.name, section: c.section ?? '', teacher: person(c.teacherId), students: c.students.length,
        mine: same(c.teacherId?._id, req.user.id), subjects: c.subjects.length,
        // For a student: whether they are in it, and if not, how they could get in.
        joined: student ? c.students.some((x: any) => same(x, req.user.id)) : undefined, joining: c.joining ?? 'closed',
        // The subjects the caller teaches in a class that is not their own.
        teaches: c.subjects.filter((s: any) => same(s.teacherId, req.user.id)).map((s: any) => s.name)
    })), 'Classes fetched'));
});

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
        subjects: visibleSubjects.map((s: any) => ({
            _id: s._id, name: s.name, teacher: person(s.teacherId),
            mode: s.mode === 'elective' ? 'elective' : 'core',
            students: (s.students ?? []).map(String),
            teaches: !isStudent && !viewer && (manages || same(s.teacherId?._id, req.user.id)),
            enrolled: !isStudent || (s.mode ?? 'core') !== 'elective' || (s.students ?? []).some((sid: unknown) => same(sid, req.user.id))
        })),
        joining: c.joining ?? 'closed',
        attendanceBy: c.attendanceBy === 'subject' ? 'subject' : 'class',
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
    await Class.updateOne({ _id: cls._id }, { $pull: { students: req.user.id } });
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
    const allowed = new Set(cls.students.map(String));
    const picked = [...new Set(ids.map(String))].filter((id) => allowed.has(id));
    subject.mode = 'elective';
    subject.students = picked as any;
    await cls.save();
    res.status(200).json(new ApiResponse(200, { students: picked.length }, 'Subject students saved'));
});

export const removeSubject = asyncHandler(async (req: Request, res: Response) => {
    const { cls } = await mustManage(req.params.id, req.user.id);
    const subject = cls.subjects.find((s) => same(s._id, req.params.subjectId));
    if (!subject) throw new ApiError(404, 'Subject not found');
    cls.subjects.pull(subject._id);
    await cls.save();
    res.status(200).json(new ApiResponse(200, null, 'Subject removed'));
});

export const deleteClass = asyncHandler(async (req: Request, res: Response) => {
    const { cls } = await mustManage(req.params.id, req.user.id);
    await cls.deleteOne();
    await removeClassWork(cls._id);
    res.status(200).json(new ApiResponse(200, null, 'Class deleted'));
});
