import { Request, Response } from 'express';
import Class from '../models/Class';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import crypto from 'crypto';

import Institution from '../models/Institution';
import InstitutionMember from '../models/InstitutionMember';

export const createClass = asyncHandler(async (req: Request, res: Response) => {
    const { name, description, academicYear, section, institutionId } = req.body;

    const institution = await Institution.findById(institutionId);
    if (!institution) throw new ApiError(404, 'Institution not found');

    const member = await InstitutionMember.findOne({ institutionId, userId: req.user.id });
    if (!member) throw new ApiError(403, 'Not a member of this institution');

    if (member.role === 'Student') {
        throw new ApiError(403, 'Students cannot create classes');
    }

    if (member.role === 'Teacher') {
        const canCreate = institution.settings?.teacherPermissions?.createClasses !== false; // Default true
        if (!canCreate) {
            throw new ApiError(403, 'Teachers do not have permission to create classes in this institution');
        }
    }

    const inviteLink = crypto.randomBytes(8).toString('hex');

    const newClass = new Class({
        name,
        description,
        academicYear,
        section,
        institutionId,
        teacherId: req.user.id,
        inviteLink,
        students: []
    });

    await newClass.save();

    res.status(201).json(new ApiResponse(201, newClass, 'Class created successfully'));
});

export const getClasses = asyncHandler(async (req: Request, res: Response) => {
    const filter: any = {};
    if (req.query.institutionId) {
        filter.institutionId = req.query.institutionId;
    }
    const classes = await Class.find(filter).populate('teacherId', 'name email');
    res.status(200).json(new ApiResponse(200, classes, 'Classes fetched successfully'));
});

export const getClassById = asyncHandler(async (req: Request, res: Response) => {
    const cls = await Class.findById(req.params.id).populate('teacherId', 'name email').populate('students', 'name email');
    if (!cls) throw new ApiError(404, 'Class not found');
    res.status(200).json(new ApiResponse(200, cls, 'Class fetched successfully'));
});
