import Institution from '../models/Institution';
import InstitutionMember from '../models/InstitutionMember';
import User from '../models/User';
import AuditLog from '../models/AuditLog';
import ApiError from '../utils/ApiError';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';

export class OwnershipTransferService {
  static async transferOwnership(institutionId: string, newOwnerId: string, currentOwnerId: string, passwordConfirm: string) {
    const currentOwner = await User.findById(currentOwnerId).select('+password');
    if (!currentOwner) throw new ApiError(404, 'Current user not found');
    
    const isMatch = await bcrypt.compare(passwordConfirm, currentOwner.password || '');
    if (!isMatch) throw new ApiError(401, 'Invalid password');

    const newOwnerMembership = await InstitutionMember.findOne({ institutionId, userId: newOwnerId });
    if (!newOwnerMembership || newOwnerMembership.role !== 'Institution Admin') {
      throw new ApiError(400, 'New owner must be an existing Institution Admin');
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // 1. Update Institution ownerId
      await Institution.findByIdAndUpdate(institutionId, { ownerId: newOwnerId }, { session });
      
      // 2. Upgrade new owner
      newOwnerMembership.role = 'Owner';
      await newOwnerMembership.save({ session });
      
      // 3. Downgrade current owner to Admin
      await InstitutionMember.findOneAndUpdate(
          { institutionId, userId: currentOwnerId },
          { role: 'Institution Admin' },
          { session }
      );

      // 4. Log
      await AuditLog.create([{
        institutionId,
        userId: currentOwnerId,
        action: 'TRANSFER_OWNERSHIP',
        targetId: newOwnerId,
        targetType: 'User'
      }], { session });

      await session.commitTransaction();
      session.endSession();
      return true;
    } catch (error) {
      await session.abortTransaction();
      session.endSession();
      throw error;
    }
  }
}
