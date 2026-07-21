import { Request, Response } from 'express';
import ApiResponse from '../../../utils/ApiResponse';
import asyncHandler from '../../../utils/asyncHandler';
import ExamBuilderService from '../services/ExamBuilderService';

export const uploadExam = asyncHandler(async (req: Request, res: Response) => {
    const exam = await ExamBuilderService.uploadUserExam(req.body, (req as any).user.id);
    res.status(201).json(new ApiResponse(201, exam, 'Exam uploaded successfully'));
});

export const getMyExams = asyncHandler(async (req: Request, res: Response) => {
    const exams = await ExamBuilderService.getUserExams((req as any).user.id);
    res.status(200).json(new ApiResponse(200, exams, 'User exams fetched'));
});

export const getExamById = asyncHandler(async (req: Request, res: Response) => {
    const exam = await ExamBuilderService.getUserExamDetails(req.params.id, (req as any).user.id);
    res.status(200).json(new ApiResponse(200, exam, 'Exam fetched'));
});

export const deleteExam = asyncHandler(async (req: Request, res: Response) => {
    await ExamBuilderService.deleteUserExam(req.params.id, (req as any).user.id);
    res.status(200).json(new ApiResponse(200, null, 'Exam deleted successfully'));
});
