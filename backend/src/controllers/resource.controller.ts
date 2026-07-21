import { Request, Response } from 'express';
import Resource from '../models/Resource';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

export const createResource = asyncHandler(async (req: Request, res: Response) => {
    const { title, description, resourceType, subjectId, institutionId, classId, url } = req.body;
    
    // Authorization check would go here for admin/teacher...
    
    const newResource = new Resource({
        title,
        description,
        resourceType,
        subjectId,
        institutionId,
        classId,
        teacherId: req.user.id,
        url
    });

    await newResource.save();
    res.status(201).json(new ApiResponse(201, newResource, 'Resource created successfully'));
});

export const getResources = asyncHandler(async (req: Request, res: Response) => {
    const filter: any = {};
    if (req.query.institutionId) filter.institutionId = req.query.institutionId;
    if (req.query.subjectId) filter.subjectId = req.query.subjectId;
    if (req.query.classId) filter.classId = req.query.classId;

    const resources = await Resource.find(filter).populate('teacherId', 'name email').sort({ createdAt: -1 });
    res.status(200).json(new ApiResponse(200, resources, 'Resources fetched successfully'));
});
