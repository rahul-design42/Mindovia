import mongoose from 'mongoose';
import InstitutionMember from '../models/InstitutionMember';
import ApiError from '../utils/ApiError';

export class MembershipService {
  static async getMemberships(userId: string) {
    return await InstitutionMember.find({ userId }).populate('institutionId');
  }

  static async getInstitutionMembers(institutionId: string, withEmail = false) {
    return await InstitutionMember.find({ institutionId, status: 'Active' }).populate('userId', `displayName username avatar${withEmail ? ' email' : ''}`);
  }

  static async getMembership(institutionId: string, userId: string) {
    return await InstitutionMember.findOne({ institutionId, userId });
  }

  static async joinInstitution(institutionId: string, userId: string, role: string = 'Student', status: string = 'Pending') {
    const existing = await this.getMembership(institutionId, userId);
    if (existing) {
      throw new ApiError(400, 'User is already a member or has a pending request');
    }

    const membership = new InstitutionMember({
      institutionId,
      userId,
      role,
      status
    });

    return await membership.save();
  }

  static async updateMembershipStatus(institutionId: string, userId: string, status: string) {
    const membership = await InstitutionMember.findOneAndUpdate(
      { institutionId, userId },
      { $set: { status } },
      { new: true }
    );
    if (!membership) {
      throw new ApiError(404, 'Membership not found');
    }
    return membership;
  }

  static async removeMember(institutionId: string, userId: string) {
    const result = await InstitutionMember.findOneAndDelete({ institutionId, userId });
    if (!result) {
      throw new ApiError(404, 'Membership not found');
    }
    return result;
  }
}
