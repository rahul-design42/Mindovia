import { Request, Response } from 'express';
import * as aiService from '../services/ai.service';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

export const chat = asyncHandler(async (req: Request, res: Response) => {
    const { message } = req.body;
    const response = await aiService.chatWithAi(message, req.user.id);
    res.status(200).json(new ApiResponse(200, response, 'Chat response'));
});

export const strategy = asyncHandler(async (req: Request, res: Response) => {
    const response = await aiService.generateStrategy(req.user.id);
    res.status(200).json(new ApiResponse(200, response, 'Strategy generated'));
});

export const recommendations = asyncHandler(async (req: Request, res: Response) => {
    const response = await aiService.getRecommendations(req.user.id);
    res.status(200).json(new ApiResponse(200, response, 'Recommendations'));
});
