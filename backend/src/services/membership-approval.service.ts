import InstitutionJoinRequest from '../models/InstitutionJoinRequest';
import InstitutionMember from '../models/InstitutionMember';
import AuditLog from '../models/AuditLog';
import ApiError from '../utils/ApiError';

export class MembershipApprovalService {
  static async getPendingRequests(institutionId: string) {
    return InstitutionJoinRequest.find({ institution: institutionId, status: 'Pending' })
      .populate('user', 'name displayName username avatar email');
  }

  static async approveRequest(requestId: string, institutionId: string, approverId: string) {
    const request = await InstitutionJoinRequest.findOne({ _id: requestId, institution: institutionId });
    if (!request) throw new ApiError(404, 'Request not found');
    if (request.status !== 'Pending') throw new ApiError(400, 'Request already processed');

    request.status = 'Approved';
    await request.save();

    // Create member
    const member = new InstitutionMember({
      institutionId,
      userId: request.user,
      role: request.role,
      status: 'Active'
    });
    await member.save();

    await AuditLog.create({
      institutionId,
      userId: approverId,
      action: 'APPROVE_JOIN_REQUEST',
      targetId: request.user,
      targetType: 'User',
      details: { role: request.role }
    });

    // Trigger assignment engine
    const { AssignmentService } = require('./assignment.service');
    await AssignmentService.evaluateAndAssign(member._id);

    return member;
  }

  static async rejectRequest(requestId: string, institutionId: string, approverId: string) {
    const request = await InstitutionJoinRequest.findOne({ _id: requestId, institution: institutionId });
    if (!request) throw new ApiError(404, 'Request not found');
    if (request.status !== 'Pending') throw new ApiError(400, 'Request already processed');

    request.status = 'Rejected';
    await request.save();

    await AuditLog.create({
      institutionId,
      userId: approverId,
      action: 'REJECT_JOIN_REQUEST',
      targetId: request.user,
      targetType: 'User'
    });
    
    return request;
  }
}
