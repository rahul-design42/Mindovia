import { Request, Response } from 'express';
import * as CourseService from '../services/course.service';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

export const getCourses = asyncHandler(async (req: Request, res: Response) => {
    const courses = await CourseService.getAllCourses();
    res.status(200).json(new ApiResponse(200, courses, 'Courses fetched'));
});

export const getCourseById = asyncHandler(async (req: Request, res: Response) => {
    const course = await CourseService.getCourseById(req.params.id);
    res.status(200).json(new ApiResponse(200, course, 'Course fetched'));
});

export const createCourse = asyncHandler(async (req: Request, res: Response) => {
    const course = await CourseService.createCourse(req.body);
    res.status(201).json(new ApiResponse(201, course, 'Course created'));
});

export const updateCourse = asyncHandler(async (req: Request, res: Response) => {
    const course = await CourseService.updateCourse(req.params.id, req.body);
    res.status(200).json(new ApiResponse(200, course, 'Course updated'));
});

export const deleteCourse = asyncHandler(async (req: Request, res: Response) => {
    await CourseService.deleteCourse(req.params.id);
    res.status(200).json(new ApiResponse(200, null, 'Course deleted'));
});
