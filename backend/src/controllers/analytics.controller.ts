import { Request, Response } from 'express';
import Analytics from '../models/Analytics';
import User from '../models/User';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

export const getOverview = asyncHandler(async (req: Request, res: Response) => {
    const user = await User.findById(req.user.id);
    const analytics = await Analytics.findOne({ user: req.user.id });
    
    const overview = {
        totalScore: analytics?.data?.totalScore || 0,
        rank: user?.rank || 0,
        streak: user?.streak || 0
    };
    res.status(200).json(new ApiResponse(200, overview, 'Overview fetched'));
});

export const getSubjectAnalytics = asyncHandler(async (req: Request, res: Response) => {
    const analytics = await Analytics.findOne({ user: req.user.id });
    const subjectData = analytics?.data?.subjects || {};
    res.status(200).json(new ApiResponse(200, subjectData, 'Subject analytics fetched'));
});

export const getGrowthTrend = asyncHandler(async (req: Request, res: Response) => {
    const analytics = await Analytics.findOne({ user: req.user.id });
    const trendData = analytics?.data?.trend || [];
    res.status(200).json(new ApiResponse(200, trendData, 'Trend fetched'));
});

export const getWeakAreas = asyncHandler(async (req: Request, res: Response) => {
    const analytics = await Analytics.findOne({ user: req.user.id });
    const weakAreas = analytics?.data?.weakAreas || [];
    res.status(200).json(new ApiResponse(200, weakAreas, 'Weak areas fetched'));
});

export const getStrengths = asyncHandler(async (req: Request, res: Response) => {
    const analytics = await Analytics.findOne({ user: req.user.id });
    const strengths = analytics?.data?.strengths || [];
    res.status(200).json(new ApiResponse(200, strengths, 'Strengths fetched'));
});
