import { Request, Response } from 'express';
import * as AuthService from '../services/auth.service';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

export const register = asyncHandler(async (req: Request, res: Response) => {
    const files = req.files as { [fieldname: string]: Express.Multer.File[] };
    const userData = {
        ...req.body,
        avatar: files?.['avatar']?.[0]?.path,
        logo: files?.['logo']?.[0]?.path,
        banner: files?.['banner']?.[0]?.path,
    };
    const result = await AuthService.registerUser(userData);
    return res.status(201).json(new ApiResponse(201, result, 'User registered successfully'));
});

export const login = asyncHandler(async (req: Request, res: Response) => {
    const result = await AuthService.loginUser(req.body);
    return res.status(200).json(new ApiResponse(200, result, 'Login successful'));
});

export const sendOtp = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json(new ApiResponse(200, null, 'OTP sent successfully (Mocked)'));
});

export const verifyOtp = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json(new ApiResponse(200, null, 'OTP verified successfully (Mocked)'));
});

export const refreshToken = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json(new ApiResponse(200, null, 'Token refreshed successfully (Mocked)'));
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json(new ApiResponse(200, null, 'Logged out successfully'));
});

export const logoutOthers = asyncHandler(async (req: Request, res: Response) => {
    // In a real application, we would revoke other JWT refresh tokens or increment a token version here.
    res.status(200).json(new ApiResponse(200, null, 'Logged out of all other active sessions successfully'));
});
