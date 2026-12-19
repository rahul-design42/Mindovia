import { Request, Response } from 'express';
import Resource from '../models/Resource';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import { myInstitutionIds, requireMember, requireOpenMember, STAFF } from '../utils/membership';

export const createResource = asyncHandler(async (req: Request, res: Response) => {
    const { title, description, resourceType, subjectId, institutionId, classId, url } = req.body;
    
    await requireOpenMember(institutionId, req.user.id, STAFF);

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
    if (req.query.institutionId) {
        await requireMember(req.query.institutionId, req.user.id);
        filter.institutionId = req.query.institutionId;
    } else {
        filter.institutionId = { $in: await myInstitutionIds(req.user.id) };
    }
    if (req.query.subjectId) filter.subjectId = req.query.subjectId;
    if (req.query.classId) filter.classId = req.query.classId;

    const resources = await Resource.find(filter).populate('teacherId', 'displayName avatar').sort({ createdAt: -1 });
    res.status(200).json(new ApiResponse(200, resources, 'Resources fetched successfully'));
});
