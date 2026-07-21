import { Request, Response } from 'express';
import * as TestService from '../services/test.service';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

export const getTests = asyncHandler(async (req: Request, res: Response) => {
    const tests = await TestService.getAllTests();
    res.status(200).json(new ApiResponse(200, tests, 'Tests fetched'));
});

export const getTestById = asyncHandler(async (req: Request, res: Response) => {
    const test = await TestService.getTestById(req.params.id);
    res.status(200).json(new ApiResponse(200, test, 'Test fetched'));
});

export const createTest = asyncHandler(async (req: Request, res: Response) => {
    const test = await TestService.createTest(req.body);
    res.status(201).json(new ApiResponse(201, test, 'Test created'));
});

export const updateTest = asyncHandler(async (req: Request, res: Response) => {
    const test = await TestService.updateTest(req.params.id, req.body);
    res.status(200).json(new ApiResponse(200, test, 'Test updated'));
});

export const deleteTest = asyncHandler(async (req: Request, res: Response) => {
    await TestService.deleteTest(req.params.id);
    res.status(200).json(new ApiResponse(200, null, 'Test deleted'));
});

export const startTest = asyncHandler(async (req: Request, res: Response) => {
    const response = await TestService.startTest(req.params.id, req.user.id);
    res.status(200).json(new ApiResponse(200, response, 'Test started'));
});

export const submitTest = asyncHandler(async (req: Request, res: Response) => {
    const response = await TestService.submitTest(req.params.id, req.user.id, req.body.answers);
    res.status(200).json(new ApiResponse(200, response, 'Test submitted successfully'));
});
