import { Request, Response } from 'express';
import asyncHandler from '../../../utils/asyncHandler';
import ApiResponse from '../../../utils/ApiResponse';
import draftService from '../services/draft.service';
import { ExamDeletionService } from '../services/ExamDeletionService';

export const createDraft = asyncHandler(async (req: Request, res: Response) => {
    const draft = await draftService.createDraft((req.user as any)._id, req.body);
    res.status(201).json(new ApiResponse(201, draft, 'Draft created successfully'));
});

export const getMyDrafts = asyncHandler(async (req: Request, res: Response) => {
    const drafts = await draftService.getDraftsByUser((req.user as any)._id);
    res.status(200).json(new ApiResponse(200, drafts, 'Drafts fetched successfully'));
});

export const getDraft = asyncHandler(async (req: Request, res: Response) => {
    const draft = await draftService.getDraftById(req.params.id, (req.user as any)._id);
    res.status(200).json(new ApiResponse(200, draft, 'Draft fetched successfully'));
});

export const updateDraft = asyncHandler(async (req: Request, res: Response) => {
    const draft = await draftService.updateDraft(req.params.id, (req.user as any)._id, req.body);
    res.status(200).json(new ApiResponse(200, draft, 'Draft updated successfully'));
});

export const deleteDraft = asyncHandler(async (req: Request, res: Response) => {
    await ExamDeletionService.deleteDraft(req.params.id, req.user);
    res.status(200).json(new ApiResponse(200, {}, 'Draft deleted successfully'));
});

export const publishDraft = asyncHandler(async (req: Request, res: Response) => {
    // 1. Get draft
    const draft = await draftService.getDraftById(req.params.id, (req.user as any)._id);
    
    // 2. Validate Draft JSON
    // Instead of duplicating logic, we can reuse importExam's validation logic, or create a ValidationService
    
    // For now, we simulate sending it to the import controller by mocking req and res
    // But a cleaner way is to extract import logic to exam.service.ts
    // Let's pass the jsonData to the same logic
    
    req.body.jsonData = draft.examData;
    
    // Optional: After successful publish, we should delete the draft or mark it as published
    // We will let the frontend call /upsc/exams/import directly with the draft.examData for Phase 1.
    
    res.status(200).json(new ApiResponse(200, draft, 'Draft ready for publishing'));
});


