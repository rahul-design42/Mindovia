import { Request, Response } from 'express';
import asyncHandler from '../../../utils/asyncHandler';
import ApiResponse from '../../../utils/ApiResponse';
import ExamBuilderService from '../services/ExamBuilderService';
import { ExamDeletionService } from '../services/ExamDeletionService';

export const generateExam = asyncHandler(async (req: Request, res: Response) => {
    const exam = await ExamBuilderService.generateExam(req.body);
    res.status(201).json(new ApiResponse(201, exam, 'Exam generated successfully'));
});

export const getExams = asyncHandler(async (req: Request, res: Response) => {
    const filters: any = {};
    if (req.query.examType) filters.examType = req.query.examType;
    if (req.query.year) filters.year = req.query.year;
    if (req.query.institutionId) filters.institutionId = req.query.institutionId;

    const exams = await ExamBuilderService.getExams(filters, req.user, req.query);
    res.status(200).json(new ApiResponse(200, exams, 'Exams fetched'));
});

export const getExamDetails = asyncHandler(async (req: Request, res: Response) => {
    const examData = await ExamBuilderService.getExamDetails(req.params.id, req.user);
    res.status(200).json(new ApiResponse(200, examData, 'Exam details fetched'));
});

export const updateExamDetails = asyncHandler(async (req: Request, res: Response) => {
    const exam = await ExamBuilderService.updateExamDetails(req.params.id, req.body);
    res.status(200).json(new ApiResponse(200, exam, 'Exam updated successfully'));
});

export const deleteExamAdmin = asyncHandler(async (req: Request, res: Response) => {
    await ExamDeletionService.deleteExam(req.params.id, req.user);
    res.status(200).json(new ApiResponse(200, {}, 'Exam and all related data deleted successfully'));
});
