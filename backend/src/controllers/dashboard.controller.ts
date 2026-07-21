import { Request, Response } from 'express';
import asyncHandler from '../utils/asyncHandler';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import { StudentDashboardService } from '../services/student-dashboard.service';
import { TeacherDashboardService } from '../services/teacher-dashboard.service';
import { PlatformDashboardService } from '../services/platform-dashboard.service';

export const getStudentDashboard = asyncHandler(async (req: Request, res: Response) => {
    const user = req.user;
    
    // Any user can fetch a student dashboard (it will pull data from their Student memberships)

    const data = await StudentDashboardService.getDashboardData(user.id);

    res.status(200).json(new ApiResponse(200, data, 'Student dashboard fetched successfully'));
});

export const getTeacherDashboard = asyncHandler(async (req: Request, res: Response) => {
    const user = req.user;
    
    // Any user can fetch a teacher dashboard (it will pull data from their Teacher memberships)

    const data = await TeacherDashboardService.getDashboardData(user.id);

    res.status(200).json(new ApiResponse(200, data, 'Teacher dashboard fetched successfully'));
});

export const getPlatformDashboard = asyncHandler(async (req: Request, res: Response) => {
    const user = req.user;
    
    if (user.globalRole !== 'Platform Admin') {
        throw new ApiError(403, 'Only Platform Admins can access the global dashboard');
    }

    const data = await PlatformDashboardService.getDashboardData();

    res.status(200).json(new ApiResponse(200, data, 'Platform dashboard fetched successfully'));
});
