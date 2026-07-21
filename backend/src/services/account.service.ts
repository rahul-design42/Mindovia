import mongoose from 'mongoose';
import User from '../models/User';
import Class from '../models/Class';
import Institution from '../models/Institution';
import InstitutionMember from '../models/InstitutionMember';
import ApiError from '../utils/ApiError';
import { DeletionPolicy } from '../config/deletionPolicy';

export class AccountService {
  static async initiateAccountDeletion(userId: string, institutionAction?: 'transfer' | 'close') {
    const user = await User.findById(userId);
    if (!user) throw new ApiError(404, 'User not found');
    if (user.deletionStatus !== 'Active') throw new ApiError(400, 'Account is already pending deletion');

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

    // Role-based validation
    if (highestRole === 'Teacher') {
      const activeClasses = await Class.countDocuments({ teacherId: user._id });
      if (activeClasses > 0) {
        throw new ApiError(400, 'You currently manage active classes. Please transfer ownership or ask your Institution Administrator to reassign your classes before deleting your account.');
      }
    }

    if (highestRole === 'Institution Owner') {
      if (!institutionAction) {
        throw new ApiError(400, 'INSTITUTION_OWNER_ACTION_REQUIRED'); 
      }
      
      if (institutionAction === 'transfer') {
        throw new ApiError(400, 'Please transfer ownership to another administrator in institution settings before deleting your account.');
      }

      if (institutionAction === 'close') {
        for (const membership of ownerMemberships) {
          const inst = await Institution.findById(membership.institutionId);
          if (inst) {
            inst.status = 'Closing';
            inst.closedAt = new Date();
            const instRecoveryDays = DeletionPolicy.institutionClosureRecoveryDays;
            const instPermDeleteAt = new Date();
            instPermDeleteAt.setDate(instPermDeleteAt.getDate() + instRecoveryDays);
            inst.recoveryEndsAt = instPermDeleteAt;
            await inst.save();
          }
        }
      }
    }

    if (highestRole === 'Platform Admin') {
      const platformAdminCount = await User.countDocuments({
        globalRole: 'Platform Admin',
        deletionStatus: 'Active'
      });
      if (platformAdminCount <= 1) {
        throw new ApiError(400, 'You are currently the only active Platform Administrator. Mindovia must always have at least one active Platform Administrator. Create another Platform Administrator or transfer platform administration before deleting your account.');
      }
    }

    // Prepare deletion
    const deletedAt = new Date();
    
    // Save original name for recovery
    const originalName = user.displayName;
    const newName = highestRole === 'Teacher' ? 'Deleted Teacher' : 'Deleted User';

    // Store original details in preferences for recovery
    const updatedPreferences = {
      ...(user.preferences || {}),
      originalDisplayName: originalName,
      originalAvatar: user.avatar
    };

    user.deletedAt = deletedAt;
    user.displayName = newName;
    user.avatar = ''; // Remove avatar visually
    user.preferences = updatedPreferences;

    if (recoveryDays === 0) {
      user.deletionStatus = 'Deleted';
      // In a real app we might completely drop the row or just permanently scrub here
      user.displayName = 'Deleted Student';
      user.username = `deleted_${Date.now()}`;
      user.email = `deleted_${Date.now()}@mindovia.local`;
      user.password = '';
    } else {
      user.deletionStatus = 'Pending Deletion';
      const recoveryEndsAt = new Date();
      recoveryEndsAt.setDate(recoveryEndsAt.getDate() + recoveryDays);
      user.recoveryEndsAt = recoveryEndsAt;
    }

    await user.save();

    if (recoveryDays === 0) {
      return { message: 'Account has been permanently deleted.', recoveryEndsAt: null };
    }

    return {
      message: `Account scheduled for deletion. You have ${recoveryDays} days to recover it.`,
      recoveryEndsAt: user.recoveryEndsAt
    };
  }

  static async recoverAccount(userId: string) {
    const user = await User.findById(userId);
    if (!user) throw new ApiError(404, 'User not found');
    if (user.deletionStatus === 'Active') return user; 
    if (user.deletionStatus === 'Deleted') throw new ApiError(400, 'Account has already been permanently deleted');

    // Restore name and avatar
    const originalName = user.preferences?.originalDisplayName || 'Restored User';
    const originalAvatar = user.preferences?.originalAvatar || '';

    user.deletionStatus = 'Active';
    user.deletedAt = undefined;
    user.recoveryEndsAt = undefined;
    user.displayName = originalName;
    user.avatar = originalAvatar;

    if (user.preferences) {
      delete user.preferences.originalDisplayName;
      delete user.preferences.originalAvatar;
    }

    await user.save();

    // Recover owned closing institutions
    const ownerMemberships = await InstitutionMember.find({ userId: user._id, role: 'Owner' });
    for (const membership of ownerMemberships) {
      const inst = await Institution.findById(membership.institutionId);
      if (inst && inst.status === 'Closing') {
        inst.status = 'Active';
        inst.closedAt = undefined;
        inst.recoveryEndsAt = undefined;
        await inst.save();
      }
    }

    return user;
  }
}
