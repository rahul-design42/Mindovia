import { Request, Response } from 'express';
import asyncHandler from '../../../utils/asyncHandler';
import ApiResponse from '../../../utils/ApiResponse';
import ExamAttemptService from '../services/ExamAttemptService';
import ExamEvaluationService from '../services/ExamEvaluationService';
import ExamAnalyticsService from '../services/ExamAnalyticsService';

export const startAttempt = asyncHandler(async (req: Request, res: Response) => {
    const attempt = await ExamAttemptService.startAttempt(req.body.examId, (req as any).user.id);
    res.status(201).json(new ApiResponse(201, attempt, 'Test attempt started'));
});

export const autosaveAnswer = asyncHandler(async (req: Request, res: Response) => {
    await ExamAttemptService.autosaveAnswer(req.params.attemptId, (req as any).user.id, req.body);
    res.status(200).json(new ApiResponse(200, null, 'Saved'));
});

export const submitAttempt = asyncHandler(async (req: Request, res: Response) => {
    const attempt = await ExamEvaluationService.submitAttempt(req.params.attemptId, (req as any).user);
    res.status(200).json(new ApiResponse(200, attempt, 'Test submitted successfully'));
});

export const getAttemptAnalytics = asyncHandler(async (req: Request, res: Response) => {
    const analytics = await ExamAnalyticsService.getAttemptAnalytics(req.params.attemptId, (req as any).user);
    res.status(200).json(new ApiResponse(200, analytics, 'Analytics fetched'));
});

export const getAttempt = asyncHandler(async (req: Request, res: Response) => {
    const attempt = await ExamAttemptService.getAttempt(req.params.attemptId, (req as any).user);
    res.status(200).json(new ApiResponse(200, attempt, 'Attempt fetched'));
});

export const getExamSubmissions = asyncHandler(async (req: Request, res: Response) => {
    const data = await ExamEvaluationService.getExamSubmissions(req.params.examId, (req as any).user);
    res.status(200).json(new ApiResponse(200, data, 'Submissions fetched'));
});

export const evaluateDescriptiveAnswer = asyncHandler(async (req: Request, res: Response) => {
    const { attemptId, questionId } = req.params;
    const response = await ExamEvaluationService.evaluateDescriptiveAnswer(attemptId, questionId, req.body, (req as any).user);
    res.status(200).json(new ApiResponse(200, response, 'Evaluated successfully'));
});

export const getExamLifetimeProgress = asyncHandler(async (req: Request, res: Response) => {
    const data = await ExamAnalyticsService.getExamLifetimeAnalytics(req.params.examId, (req as any).user);
    res.status(200).json(new ApiResponse(200, data, 'Progress analytics fetched'));
});

export const recordIntegrityEvent = asyncHandler(async (req: Request, res: Response) => {
    const attempt = await ExamAttemptService.recordIntegrityEvent(req.params.attemptId, (req as any).user, req.body);
    res.status(200).json(new ApiResponse(200, attempt, 'Integrity event recorded'));
});
