import { Request, Response } from 'express';
import Subject from '../models/Subject';
import Chapter from '../models/Chapter';
import UserProgress from '../models/UserProgress';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import { requireMember, requireOpenMember, STAFF } from '../utils/membership';

export const getSubjects = asyncHandler(async (req: Request, res: Response) => {
    const filter: any = {};
    if (req.query.institutionId) {
        await requireMember(req.query.institutionId, req.user.id);
        filter.institutionId = req.query.institutionId;
    } else {
        filter.institutionId = null;
    }
    const subjects = await Subject.find(filter);
    res.status(200).json(new ApiResponse(200, subjects, 'Subjects fetched'));
});

export const createSubject = asyncHandler(async (req: Request, res: Response) => {
    const { name, icon, color, institutionId } = req.body;
    // Subjects without an institution are shared by everyone, so only the platform admin makes them.
    if (institutionId) await requireOpenMember(institutionId, req.user.id, STAFF);
    else if (req.user.globalRole !== 'Platform Admin') throw new ApiError(403, 'Choose an institution');
    const newSubject = await Subject.create({ name, icon, color, institutionId });
    res.status(201).json(new ApiResponse(201, newSubject, 'Subject created'));
});

export const getSubjectById = asyncHandler(async (req: Request, res: Response) => {
    const subject = await Subject.findById(req.params.id);
    if (!subject) throw new ApiError(404, 'Subject not found');
    res.status(200).json(new ApiResponse(200, subject, 'Subject fetched'));
});

export const getSubjectChapters = asyncHandler(async (req: Request, res: Response) => {
    const chapters = await Chapter.find({ subjectId: req.params.id });
    res.status(200).json(new ApiResponse(200, chapters, 'Chapters fetched'));
});

export const getSubjectProgress = asyncHandler(async (req: Request, res: Response) => {
    const chaptersCount = await Chapter.countDocuments({ subjectId: req.params.id });
    const progressDoc = await UserProgress.findOne({ user: req.user.id });
    
    const completed = progressDoc?.completedTopics || 0;
    const progress = chaptersCount > 0 ? Math.min((completed / chaptersCount) * 100, 100) : 0;
    
    res.status(200).json(new ApiResponse(200, { progress }, 'Progress fetched'));
});
