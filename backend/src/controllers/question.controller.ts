import { Request, Response } from 'express';
import Question from '../modules/exam/models/Question';
import asyncHandler from '../utils/asyncHandler';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';

export const getQuestionsForReview = asyncHandler(async (req: Request, res: Response) => {
    // Moderators/Admins can see draft and pending_review
    const status = req.query.status || 'pending_review';
    const questions = await Question.find({ status }).populate('paperId', 'title year').limit(50);
    res.status(200).json(new ApiResponse(200, questions, 'Questions fetched for review'));
});

export const updateQuestionStatus = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { status, subject, topic, difficulty, correctAnswer, explanation } = req.body;
    
    // Validate status transition
    const validStatuses = ['draft', 'pending_review', 'approved', 'published', 'rejected'];
    if (!validStatuses.includes(status)) {
        throw new ApiError(400, 'Invalid status');
    }

    const question = await Question.findByIdAndUpdate(id, {
        status,
        ...(subject && { subject }),
        ...(topic && { topic }),
        ...(difficulty && { difficulty }),
        ...(correctAnswer && { correctAnswer }),
        ...(explanation && { explanation })
    }, { new: true });

    if (!question) throw new ApiError(404, 'Question not found');

    res.status(200).json(new ApiResponse(200, question, 'Question updated successfully'));
});

export const editQuestionBody = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { questionText, options, correctAnswer, explanation, subject, topic, difficulty, marks, negativeMarks } = req.body;

    const updateData: any = {};
    if (questionText !== undefined) updateData.questionText = questionText;
    if (options !== undefined) updateData.options = options;
    if (correctAnswer !== undefined) updateData.correctAnswer = correctAnswer;
    if (explanation !== undefined) updateData.explanation = explanation;
    if (subject !== undefined) updateData.subject = subject;
    if (topic !== undefined) updateData.topic = topic;
    if (difficulty !== undefined) updateData.difficulty = difficulty;
    if (marks !== undefined) updateData.marks = marks;
    if (negativeMarks !== undefined) updateData.negativeMarks = negativeMarks;

    const question = await Question.findByIdAndUpdate(id, updateData, { new: true });
    if (!question) throw new ApiError(404, 'Question not found');

    res.status(200).json(new ApiResponse(200, question, 'Question updated successfully'));
});

export const getPublishedQuestions = asyncHandler(async (req: Request, res: Response) => {
    const filters: any = { status: 'published' };
    if (req.query.subject) filters.subject = req.query.subject;
    if (req.query.year) filters.year = req.query.year;

    const limit = parseInt(req.query.limit as string) || 20;
    const page = parseInt(req.query.page as string) || 1;
    const skip = (page - 1) * limit;

    const questions = await Question.find(filters).skip(skip).limit(limit);
    res.status(200).json(new ApiResponse(200, questions, 'Published questions fetched'));
});

export const getQuestionDetails = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const question = await Question.findById(id);
    if (!question) throw new ApiError(404, 'Question not found');
    res.status(200).json(new ApiResponse(200, question, 'Question details fetched'));
});
