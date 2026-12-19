import { Request, Response } from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import Class from '../models/Class';
import InstitutionMember from '../models/InstitutionMember';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import { ADMINS, requireMember, requireOpenMember, STAFF } from '../utils/membership';

// A class is a group of an institution's students with one teacher.
// Admins manage every class; a teacher manages the classes they teach. Students see only the classes they are in.

const text = (value: unknown, label: string, max: number, required = false) => {
    const v = String(value ?? '').trim();
    if (required && !v) throw new ApiError(400, `Give the class a ${label}`);
    if (v.length > max) throw new ApiError(400, `The ${label} is too long`);
    return v;
};
const person = (u: any) => (u ? { _id: u._id, displayName: u.displayName, avatar: u.avatar } : null);
const same = (a: unknown, b: unknown) => String(a) === String(b);

/** The class, the caller's membership, and whether the caller may change the class. */
const open = async (id: string, userId: string) => {
    if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Class not found');
    const cls = await Class.findById(id);
    if (!cls) throw new ApiError(404, 'Class not found');
    const member = await requireMember(cls.institutionId, userId);
    const admin = ADMINS.includes(member.role);
    const manages = admin || (member.role === 'Teacher' && same(cls.teacherId, userId));
    if (member.role === 'Student' && !cls.students.some((s) => same(s, userId))) throw new ApiError(403, 'You are not in this class');
    return { cls, admin, manages };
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
    const member = await requireOpenMember(institutionId, req.user.id, STAFF);
    // A teacher opens their own class; an admin may give it to any teacher.
    const teacherId = ADMINS.includes(member.role) && req.body.teacherId ? await teacherIn(institutionId, req.body.teacherId) : req.user.id;
    const cls = await Class.create({
        name: text(req.body.name, 'name', 80, true),
        section: text(req.body.section, 'note', 80),
        institutionId,
        teacherId,
        inviteLink: crypto.randomBytes(8).toString('hex'),
        students: []
    });
    res.status(201).json(new ApiResponse(201, { _id: cls._id }, 'Class created'));
});

export const getClasses = asyncHandler(async (req: Request, res: Response) => {
    const member = await requireMember(req.query.institutionId, req.user.id);
    const filter: any = { institutionId: member.institutionId };
    if (member.role === 'Student') filter.students = req.user.id;
    const classes = await Class.find(filter).sort({ name: 1 }).populate('teacherId', 'displayName avatar');
    res.status(200).json(new ApiResponse(200, classes.map((c: any) => ({
        _id: c._id, name: c.name, section: c.section ?? '', teacher: person(c.teacherId), students: c.students.length,
        mine: same(c.teacherId?._id, req.user.id)
    })), 'Classes fetched'));
});

export const getClassById = asyncHandler(async (req: Request, res: Response) => {
    const { cls, admin, manages } = await open(req.params.id, req.user.id);
    await cls.populate([{ path: 'teacherId', select: 'displayName avatar' }, { path: 'students', select: 'displayName avatar' }]);
    const c: any = cls;
    res.status(200).json(new ApiResponse(200, {
        _id: c._id, institutionId: c.institutionId, name: c.name, section: c.section ?? '', teacher: person(c.teacherId),
        students: c.students.filter(Boolean).map(person).sort((a: any, b: any) => a.displayName.localeCompare(b.displayName)),
        manages, admin
    }, 'Class fetched'));
});

export const updateClass = asyncHandler(async (req: Request, res: Response) => {
    const { cls, admin } = await mustManage(req.params.id, req.user.id);
    if (req.body.name !== undefined) cls.name = text(req.body.name, 'name', 80, true);
    if (req.body.section !== undefined) cls.section = text(req.body.section, 'note', 80);
    if (req.body.teacherId !== undefined) {
        if (!admin) throw new ApiError(403, 'Only an admin can change the class teacher');
        cls.teacherId = await teacherIn(cls.institutionId, req.body.teacherId);
    }
    await cls.save();
    res.status(200).json(new ApiResponse(200, null, 'Class saved'));
});

/** Sets who is in the class. Only the institution's own students can be put in one. */
export const setStudents = asyncHandler(async (req: Request, res: Response) => {
    const { cls } = await mustManage(req.params.id, req.user.id);
    const ids = req.body.studentIds;
    if (!Array.isArray(ids) || ids.some((i) => !mongoose.isValidObjectId(String(i)))) throw new ApiError(400, 'Choose the students');
    const wanted = [...new Set(ids.map(String))];
    const members = await InstitutionMember.find({ institutionId: cls.institutionId, userId: { $in: wanted }, role: 'Student', status: 'Active' }).select('userId');
    if (members.length !== wanted.length) throw new ApiError(400, 'Only students of this institution can be added');
    cls.students = members.map((m: any) => m.userId);
    await cls.save();
    res.status(200).json(new ApiResponse(200, { students: cls.students.length }, 'Students saved'));
});

export const deleteClass = asyncHandler(async (req: Request, res: Response) => {
    const { cls } = await mustManage(req.params.id, req.user.id);
    await cls.deleteOne();
    res.status(200).json(new ApiResponse(200, null, 'Class deleted'));
});
