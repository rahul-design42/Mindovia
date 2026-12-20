import { Request, Response } from 'express';
import { sharePicture } from '../services/institution.service';
import User from '../models/User';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import { changePassword } from '../services/auth.service';
import { deleteImageByUrl } from '../utils/cloudinary';

export const checkUsername = asyncHandler(async (req: Request, res: Response) => {
    const username = String(req.query.username || '').trim().toLowerCase();
    if (!username) throw new ApiError(400, 'Username query parameter is required');
    
    if (!/^[a-z0-9_]{3,30}$/.test(username)) {
        return res.status(200).json(new ApiResponse(200, { available: false }, 'Invalid username format'));
    }

    // An unfinished sign-up does not hold its username.
    const user = await User.findOne({ username }).select('emailVerified deletionStatus');
    if (user && (user.emailVerified || user.deletionStatus !== 'Active')) {
        return res.status(200).json(new ApiResponse(200, { available: false }, 'Username already taken'));
    }
    
    return res.status(200).json(new ApiResponse(200, { available: true }, 'Username available'));
});

export const getProfile = asyncHandler(async (req: Request, res: Response) => {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) throw new ApiError(404, 'User not found');
    res.status(200).json(new ApiResponse(200, user, 'Profile fetched successfully'));
});

// Only these can be changed here. Username and email are permanent. Roles, password, streak and deletion state have their own routes.
const PROFILE_FIELDS = ['displayName', 'targetExamination', 'targetYear', 'currentStage', 'attemptNumber', 'secondaryExam', 'privacySettings'];
const PREFERENCE_FIELDS = ['coverImage', 'bio', 'city', 'phone', 'languages', 'dailyGoal', 'theme', 'language'];

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
    const update: any = {};
    for (const key of PROFILE_FIELDS) if (req.body[key] !== undefined) update[key] = req.body[key];

    if (update.displayName !== undefined) {
        update.displayName = String(update.displayName).trim();
        if (!update.displayName || update.displayName.length > 60) throw new ApiError(400, 'Your name must be 1 to 60 characters');
    }
    let preferences = req.body.preferences;
    if (typeof preferences === 'string') {
        try { preferences = JSON.parse(preferences); } catch { throw new ApiError(400, 'Preferences are not valid'); }
    }
    if (preferences && typeof preferences === 'object') {
        for (const key of PREFERENCE_FIELDS) {
            const value = preferences[key];
            if (value === undefined) continue;
            const fine = value === null || ['number', 'boolean'].includes(typeof value) || (typeof value === 'string' && value.length <= 500)
                || (Array.isArray(value) && value.length <= 10 && value.every((v: unknown) => typeof v === 'string' && v.length <= 40));
            if (!fine) throw new ApiError(400, 'That value is not valid');
            update[`preferences.${key}`] = value;
        }
    }

    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    if (files?.avatar?.[0]?.path) update.avatar = files.avatar[0].path;
    else if (String(req.body.removeAvatar) === 'true') update.avatar = '';
    const oldAvatar = update.avatar === undefined ? undefined : (await User.findById(req.user.id).select('avatar'))?.avatar;
    if (files?.coverImage?.[0]?.path) update['preferences.coverImage'] = files.coverImage[0].path;

    const user = await User.findByIdAndUpdate(req.user.id, { $set: update }, { new: true, runValidators: true }).select('-password');
    if (update.avatar !== undefined && user?.globalRole === 'Institution Admin') await sharePicture.fromAccount(req.user.id, update.avatar);
    if (oldAvatar && oldAvatar !== user?.avatar) await deleteImageByUrl(oldAvatar);
    res.status(200).json(new ApiResponse(200, user, 'Profile updated successfully'));
});

export const updatePassword = asyncHandler(async (req: Request, res: Response) => {
    await changePassword(req.user.id, req.sessionId!, req.body.oldPassword, req.body.newPassword);
    res.status(200).json(new ApiResponse(200, null, 'Password changed. Your other devices were signed out.'));
});
