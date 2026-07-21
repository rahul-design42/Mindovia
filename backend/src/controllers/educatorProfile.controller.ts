import { Request, Response } from 'express';
import { EducatorProfileService } from '../services/educatorProfile.service';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import ApiError from '../utils/ApiError';

export const getMyProfile = asyncHandler(async (req: Request, res: Response) => {
    const profile = await EducatorProfileService.getProfileByUserId(req.user.id);
    if (!profile) {
        return res.status(200).json(new ApiResponse(200, null, 'No educator profile found'));
    }
    res.status(200).json(new ApiResponse(200, profile, 'Educator profile retrieved'));
});

export const getProfileById = asyncHandler(async (req: Request, res: Response) => {
    const profile = await EducatorProfileService.getProfileById(req.params.id);
    res.status(200).json(new ApiResponse(200, profile, 'Educator profile retrieved'));
});

export const getProfileByUserId = asyncHandler(async (req: Request, res: Response) => {
    const profile = await EducatorProfileService.getProfileByUserId(req.params.userId);
    if (!profile) {
        throw new ApiError(404, 'Educator profile not found');
    }
    res.status(200).json(new ApiResponse(200, profile, 'Educator profile retrieved'));
});

export const upsertProfile = asyncHandler(async (req: Request, res: Response) => {
    if (req.user.globalRole !== 'Teacher' && req.user.globalRole !== 'Institution Admin' && req.user.globalRole !== 'Platform Admin') {
        throw new ApiError(403, 'Only educators can create a professional profile.');
    }

    const files = req.files as { [fieldname: string]: Express.Multer.File[] };
    const updateData = { ...req.body };

    // Parse JSON stringified arrays/objects from form-data if present
    ['qualifications', 'experiences', 'subjects', 'expertise', 'languages', 'achievements', 'researchPapers', 'links', 'contactPreferences'].forEach(field => {
        if (typeof updateData[field] === 'string') {
            try {
                updateData[field] = JSON.parse(updateData[field]);
            } catch (e) {
                // ignore parsing error
            }
        }
    });

    if (files?.['profileImage']) {
        updateData.profileImage = files['profileImage'][0].path;
    }
    if (files?.['coverImage']) {
        updateData.coverImage = files['coverImage'][0].path;
    }

    const profile = await EducatorProfileService.upsertProfile(req.user.id, updateData);
    res.status(200).json(new ApiResponse(200, profile, 'Educator profile updated successfully'));
});

export const deleteMyProfile = asyncHandler(async (req: Request, res: Response) => {
    await EducatorProfileService.deleteProfile(req.user.id);
    res.status(200).json(new ApiResponse(200, null, 'Educator profile deleted successfully'));
});
