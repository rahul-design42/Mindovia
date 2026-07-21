import mongoose from 'mongoose';
import InstitutionJoinRequest from '../models/InstitutionJoinRequest';
import User from '../models/User';
import InstitutionActivity from '../models/InstitutionActivity';
import ApiError from '../utils/ApiError';
// Assuming we might need a socket service, but keeping it simple for now.

export class ApprovalService {
  static async getPendingRequests(institutionId: string) {
    return await InstitutionJoinRequest.find({ institution: institutionId, status: 'Pending' }).populate('user', 'displayName username avatar role createdAt');
  }

  static async approveRequest(requestId: string, institutionId: string) {
    const request = await InstitutionJoinRequest.findOne({ _id: requestId, institution: institutionId, status: 'Pending' });
    if (!request) throw new ApiError(404, 'Join request not found or already processed');

    request.status = 'Approved';
    await request.save();

    const user = await User.findById(request.user);
    if (user) {
      // Create InstitutionMember instead of modifying User
      const InstitutionMember = mongoose.model('InstitutionMember');
      await InstitutionMember.create({
        institutionId: request.institution,
        userId: user._id,
        role: request.role,
        status: 'Active'
      });

      await InstitutionActivity.create({
        institutionId: request.institution,
        type: `${request.role} Joined`,
        description: `${user.displayName} joined as a ${request.role}`,
        userId: user._id
      });
    }

    return request;
  }

  static async rejectRequest(requestId: string, institutionId: string) {
    const request = await InstitutionJoinRequest.findOne({ _id: requestId, institution: institutionId, status: 'Pending' });
    if (!request) throw new ApiError(404, 'Join request not found or already processed');

    request.status = 'Rejected';
    await request.save();
    return request;
  }
}
