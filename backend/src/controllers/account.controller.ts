import { Request, Response } from 'express';
import asyncHandler from '../utils/asyncHandler';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import { AccountService } from '../services/account.service';
import User from '../models/User';
import Session from '../models/Session';
import InstitutionMember from '../models/InstitutionMember';
import Institution from '../models/Institution';
import bcrypt from 'bcrypt';
import { DeletionPolicy } from '../config/deletionPolicy';
import { LEGAL_VERSION } from '../config/legal';
import { readBirthDate } from '../utils/age';

export const initiateDeletion = asyncHandler(async (req: Request, res: Response) => {
    const { password, institutionAction } = req.body;
    const userId = req.user.id;

    if (!password) {
        throw new ApiError(400, 'Password is required to delete your account.');
    }

    const user = await User.findById(userId);
    if (!user || !user.password) {
        throw new ApiError(404, 'User not found or password not set');
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
        throw new ApiError(400, 'Incorrect password. Account deletion aborted.');
    }

    const result = await AccountService.initiateAccountDeletion(userId, institutionAction);
    
    // Sign out every other device. This one stays so the person can still restore.
    await Session.deleteMany({ userId, _id: { $ne: req.sessionId } });

    res.status(200).json(new ApiResponse(200, result, 'Account deletion initiated'));
});

export const cancelDeletion = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user.id;
    const user = await AccountService.recoverAccount(userId);
    res.status(200).json(new ApiResponse(200, { user }, 'Account deletion cancelled. Welcome back!'));
});

export const getDeletionInfo = asyncHandler(async (req: Request, res: Response) => {
    const user = await User.findById(req.user.id);
    if (!user) throw new ApiError(404, 'User not found');

    const isPlatformAdmin = user.globalRole === 'Platform Admin';
    const ownerMemberships = await InstitutionMember.find({ userId: user._id, role: 'Owner', status: 'Active' });
    const teacherMemberships = await InstitutionMember.find({ userId: user._id, role: 'Teacher', status: 'Active' });

    let highestRole = 'Student';
    let recoveryDays = DeletionPolicy.studentRecoveryDays;

    if (isPlatformAdmin) {
      highestRole = 'Platform Admin';
      recoveryDays = DeletionPolicy.platformAdminRecoveryDays;
    } else if (ownerMemberships.length > 0) {
      highestRole = 'Institution Owner';
      recoveryDays = DeletionPolicy.institutionOwnerRecoveryDays;
    } else if (teacherMemberships.length > 0) {
      highestRole = 'Teacher';
      recoveryDays = DeletionPolicy.teacherRecoveryDays;
    }

    const ownedInstitutions = await Promise.all(
        ownerMemberships.map(async m => {
            const inst = await Institution.findById(m.institutionId).select('name');
            return inst;
        })
    );

    res.status(200).json(new ApiResponse(200, {
        deletionStatus: user.deletionStatus,
        deletedAt: user.deletedAt,
        recoveryEndsAt: user.recoveryEndsAt,
        highestRole,
        recoveryDays,
        ownedInstitutions: ownedInstitutions.filter(Boolean)
    }, 'Deletion info fetched'));
});

/** A student from before dates of birth were asked gives theirs, once. It cannot be changed afterwards. */
export const setAge = asyncHandler(async (req: Request, res: Response) => {
    if (!['Student', 'User'].includes(req.user.globalRole)) throw new ApiError(400, 'This is asked of students only');
    const birthDate = readBirthDate(req.body.birthDate);
    const done = await User.updateOne({ _id: req.user.id, birthDate: null }, {
        $set: { birthDate, agreed: { version: LEGAL_VERSION, at: new Date() } }
    });
    if (!done.matchedCount) throw new ApiError(400, 'Your date of birth is already saved');
    res.status(200).json(new ApiResponse(200, await User.findById(req.user.id).select('-password'), 'Saved'));
});
