import { Request, Response } from 'express';
import StudyPlan from '../models/StudyPlan';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

export const getPlans = asyncHandler(async (req: Request, res: Response) => {
    const plans = await StudyPlan.find({ user: req.user.id });
    res.status(200).json(new ApiResponse(200, plans, 'Plans fetched'));
});

export const getPlanById = asyncHandler(async (req: Request, res: Response) => {
    const plan = await StudyPlan.findById(req.params.id);
    if (!plan || plan.user.toString() !== req.user.id) throw new ApiError(404, 'Plan not found');
    res.status(200).json(new ApiResponse(200, plan, 'Plan fetched'));
});

export const createPlan = asyncHandler(async (req: Request, res: Response) => {
    const plan = await StudyPlan.create({ ...req.body, user: req.user.id });
    res.status(201).json(new ApiResponse(201, plan, 'Plan created'));
});

export const updatePlan = asyncHandler(async (req: Request, res: Response) => {
    const plan = await StudyPlan.findOneAndUpdate({ _id: req.params.id, user: req.user.id }, req.body, { new: true });
    if (!plan) throw new ApiError(404, 'Plan not found');
    res.status(200).json(new ApiResponse(200, plan, 'Plan updated'));
});

export const deletePlan = asyncHandler(async (req: Request, res: Response) => {
    const plan = await StudyPlan.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    if (!plan) throw new ApiError(404, 'Plan not found');
    res.status(200).json(new ApiResponse(200, null, 'Plan deleted'));
});
