import { Request, Response } from 'express';
import CurrentAffair from '../models/CurrentAffair';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

export const getCurrentAffairs = asyncHandler(async (req: Request, res: Response) => {
    const affairs = await CurrentAffair.find().sort({ publishedAt: -1 });
    res.status(200).json(new ApiResponse(200, affairs, 'Current affairs fetched'));
});

export const getCurrentAffairById = asyncHandler(async (req: Request, res: Response) => {
    const affair = await CurrentAffair.findById(req.params.id);
    if (!affair) throw new ApiError(404, 'Not found');
    res.status(200).json(new ApiResponse(200, affair, 'Current affair fetched'));
});

export const createCurrentAffair = asyncHandler(async (req: Request, res: Response) => {
    const affair = await CurrentAffair.create(req.body);
    res.status(201).json(new ApiResponse(201, affair, 'Created'));
});

export const updateCurrentAffair = asyncHandler(async (req: Request, res: Response) => {
    const affair = await CurrentAffair.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.status(200).json(new ApiResponse(200, affair, 'Updated'));
});

export const deleteCurrentAffair = asyncHandler(async (req: Request, res: Response) => {
    await CurrentAffair.findByIdAndDelete(req.params.id);
    res.status(200).json(new ApiResponse(200, null, 'Deleted'));
});
