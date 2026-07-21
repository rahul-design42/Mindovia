import { Request, Response } from 'express';
import asyncHandler from '../utils/asyncHandler';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';

import { InstitutionService } from '../services/institution.service';
import { MembershipService } from '../services/membership.service';
import { InstitutionSettingsService } from '../services/institution-settings.service';
import { InvitationService } from '../services/invitation.service';
import { MembershipApprovalService } from '../services/membership-approval.service';
import { TeacherPermissionService } from '../services/teacher-permission.service';
import { OwnershipTransferService } from '../services/ownership-transfer.service';
import { AcademicCalendarService } from '../services/academic-calendar.service';

import InstitutionMember from '../models/InstitutionMember';

// Middleware logic for role check can be abstract, but here we do simple checks
const requireAdmin = async (institutionId: string, userId: string) => {
    const member = await InstitutionMember.findOne({ institutionId, userId });
    if (!member || (member.role !== 'Owner' && member.role !== 'Institution Admin')) {
        throw new ApiError(403, 'Requires Owner or Institution Admin role');
    }
    return member;
};

const requireOwner = async (institutionId: string, userId: string) => {
    const member = await InstitutionMember.findOne({ institutionId, userId });
    if (!member || member.role !== 'Owner') {
        throw new ApiError(403, 'Requires Owner role');
    }
    return member;
};

export const getDashboardData = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    
    // Validate membership
    await requireAdmin(id, req.user.id);
    
    // Ideally use AnalyticsService, but we mock for now or do basic counts
    const mockData = {
      stats: {
        totalTeachers: await InstitutionMember.countDocuments({ institutionId: id, role: 'Teacher', status: 'Active' }),
        totalStudents: await InstitutionMember.countDocuments({ institutionId: id, role: 'Student', status: 'Active' }),
        totalClasses: 0, // Mock for now
        totalSubjects: 0,
        totalResources: 0, 
        totalTests: 0, 
        totalAssignments: 0, 
        activeUsersToday: 0
      },
      activities: [],
      announcements: []
    };
    res.status(200).json(new ApiResponse(200, mockData, 'Institution dashboard fetched successfully'));
});

export const getMyInstitution = asyncHandler(async (req: Request, res: Response) => {
    // Find the institution this user is an Admin or Owner of
    const member = await InstitutionMember.findOne({ userId: req.user.id, role: { $in: ['Owner', 'Institution Admin'] } });
    if (!member) throw new ApiError(404, 'No institution found for this admin');
    
    const institution = await InstitutionService.getInstitution(member.institutionId.toString());
    res.status(200).json(new ApiResponse(200, institution, 'My institution fetched successfully'));
});

// Basic CRUD
export const createInstitution = asyncHandler(async (req: Request, res: Response) => {
    if (req.user.globalRole !== 'Institution Admin') {
        throw new ApiError(403, 'Only Institution Admins are authorized to create institutions.');
    }
    
    // Ensure they don't already have an institution (1 admin = 1 institution)
    const existingInst = await require('../models/Institution').default.findOne({ ownerId: req.user.id });
    if (existingInst) {
        throw new ApiError(400, 'You have already created an institution workspace.');
    }

    const files = req.files as { [fieldname: string]: Express.Multer.File[] };
    const instData = {
        ...req.body,
        logo: files?.['logo']?.[0]?.path,
        banner: files?.['banner']?.[0]?.path,
    };

    const institution = await InstitutionService.createInstitution(req.user.id, instData);
    res.status(201).json(new ApiResponse(201, institution, 'Institution created successfully'));
});

export const getInstitution = asyncHandler(async (req: Request, res: Response) => {
    const institution = await InstitutionService.getInstitution(req.params.id);
    res.status(200).json(new ApiResponse(200, institution, 'Institution fetched successfully'));
});

import { deleteImageByUrl } from '../utils/cloudinary';

export const updateInstitution = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    let updateData = { ...req.body };

    const files = req.files as { [fieldname: string]: Express.Multer.File[] };
    if (files?.['logo']?.[0]?.path) {
        updateData.logo = files['logo'][0].path;
    }
    if (files?.['banner']?.[0]?.path) {
        updateData.banner = files['banner'][0].path;
    }

    if (updateData.logo || updateData.banner) {
        const existing = await InstitutionService.getInstitution(req.params.id);
        if (updateData.logo && existing.logo) {
            await deleteImageByUrl(existing.logo);
        }
        if (updateData.banner && existing.banner) {
            await deleteImageByUrl(existing.banner);
        }
    }

    const institution = await InstitutionService.updateInstitution(req.params.id, updateData);
    res.status(200).json(new ApiResponse(200, institution, 'Institution updated successfully'));
});

export const updateSettings = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    const institution = await InstitutionSettingsService.updateSettings(req.params.id, req.body, req.user.id);
    res.status(200).json(new ApiResponse(200, institution, 'Settings updated successfully'));
});

export const validateJoinCode = asyncHandler(async (req: Request, res: Response) => {
    const { code } = req.query;
    if (!code) throw new ApiError(400, 'Join code is required');
    
    const institution = await require('../models/Institution').default.findOne({ 
        $or: [ { studentJoinCode: code }, { teacherJoinCode: code } ]
    });
    
    if (!institution || institution.joinCodeStatus !== 'Active') {
        throw new ApiError(400, 'Invalid code');
    }
    
    // Check if already member
    const existingMember = await InstitutionMember.findOne({ institutionId: institution._id, userId: req.user.id });
    if (existingMember) {
        throw new ApiError(400, 'You are already a member of this institution');
    }
    
    // Check pending request
    const InstitutionJoinRequest = require('../models/InstitutionJoinRequest').default;
    const existingReq = await InstitutionJoinRequest.findOne({ institution: institution._id, user: req.user.id, status: 'Pending' });
    if (existingReq) {
        throw new ApiError(400, 'You already have a pending request for this institution');
    }
    
    res.status(200).json(new ApiResponse(200, {
        institutionName: institution.name,
        logo: institution.logo,
        requiredJoiningFields: institution.settings?.requiredJoiningFields || []
    }, 'Join code valid'));
});

export const joinInstitution = asyncHandler(async (req: Request, res: Response) => {
    const { joinCode, submittedData } = req.body;
    if (!joinCode) throw new ApiError(400, 'Join code is required');
    
    // Find institution by code
    const institution = await require('../models/Institution').default.findOne({ 
        $or: [ { studentJoinCode: joinCode }, { teacherJoinCode: joinCode } ]
    });
    
    if (!institution || institution.joinCodeStatus !== 'Active') {
        throw new ApiError(400, 'Invalid code');
    }
    
    const role = institution.studentJoinCode === joinCode ? 'Student' : 'Teacher';
    
    // Check if already member
    const existingMember = await InstitutionMember.findOne({ institutionId: institution._id, userId: req.user.id });
    if (existingMember) {
        throw new ApiError(400, 'You are already a member of this institution');
    }
    
    // Check pending request
    const InstitutionJoinRequest = require('../models/InstitutionJoinRequest').default;
    const existingReq = await InstitutionJoinRequest.findOne({ institution: institution._id, user: req.user.id, status: 'Pending' });
    if (existingReq) {
        throw new ApiError(400, 'You already have a pending request for this institution');
    }
    
    // Create request
    const joinReq = await InstitutionJoinRequest.create({
        institution: institution._id,
        user: req.user.id,
        role,
        submittedData
    });
    
    res.status(201).json(new ApiResponse(201, joinReq, 'Join request submitted successfully'));
});

export const withdrawJoinRequest = asyncHandler(async (req: Request, res: Response) => {
    const InstitutionJoinRequest = require('../models/InstitutionJoinRequest').default;
    const result = await InstitutionJoinRequest.findOneAndDelete({ user: req.user.id, status: 'Pending' });
    if (!result) throw new ApiError(404, 'No pending request found');
    res.status(200).json(new ApiResponse(200, null, 'Join request withdrawn successfully'));
});

// Invitations
export const regenerateJoinCode = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    const code = await InvitationService.regenerateCode(req.params.id, req.body.type, req.user.id);
    res.status(200).json(new ApiResponse(200, { code }, 'Code regenerated successfully'));
});

export const toggleJoinCodeStatus = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    const status = await InvitationService.toggleCodeStatus(req.params.id, req.body.status, req.user.id);
    res.status(200).json(new ApiResponse(200, { status }, 'Code status updated successfully'));
});

// Join Requests
export const getRequests = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    const requests = await MembershipApprovalService.getPendingRequests(req.params.id);
    res.status(200).json(new ApiResponse(200, requests, 'Requests fetched successfully'));
});

export const approveRequest = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    const member = await MembershipApprovalService.approveRequest(req.params.requestId, req.params.id, req.user.id);
    res.status(200).json(new ApiResponse(200, member, 'Request approved successfully'));
});

export const rejectRequest = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    await MembershipApprovalService.rejectRequest(req.params.requestId, req.params.id, req.user.id);
    res.status(200).json(new ApiResponse(200, null, 'Request rejected successfully'));
});

// Permissions
export const updateTeacherPermissions = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    const membership = await TeacherPermissionService.updatePermissions(req.params.id, req.params.teacherId, req.body.permissions, req.user.id);
    res.status(200).json(new ApiResponse(200, membership, 'Permissions updated successfully'));
});

// Members
export const getMembers = asyncHandler(async (req: Request, res: Response) => {
    const members = await MembershipService.getInstitutionMembers(req.params.id);
    res.status(200).json(new ApiResponse(200, members, 'Members fetched successfully'));
});

export const addMember = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    const newMember = await MembershipService.joinInstitution(req.params.id, req.body.userId, req.body.role, 'Active');
    res.status(201).json(new ApiResponse(201, newMember, 'Member added successfully'));
});

export const removeMember = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    await MembershipService.removeMember(req.params.id, req.params.memberId);
    res.status(200).json(new ApiResponse(200, null, 'Member removed successfully'));
});

export const updateMemberRole = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    const { role } = req.body;
    const member = await InstitutionMember.findOneAndUpdate(
        { institutionId: req.params.id, userId: req.params.memberId },
        { role },
        { new: true }
    );
    res.status(200).json(new ApiResponse(200, member, 'Member role updated successfully'));
});

// Ownership
export const transferOwnership = asyncHandler(async (req: Request, res: Response) => {
    await requireOwner(req.params.id, req.user.id);
    await OwnershipTransferService.transferOwnership(req.params.id, req.body.newOwnerId, req.user.id, req.body.passwordConfirm);
    res.status(200).json(new ApiResponse(200, null, 'Ownership transferred successfully'));
});

// Calendar
export const getCalendarEvents = asyncHandler(async (req: Request, res: Response) => {
    const member = await InstitutionMember.findOne({ institutionId: req.params.id, userId: req.user.id });
    if (!member) throw new ApiError(403, 'Not a member');
    // Simplified for now, sending empty classes array
    const events = await AcademicCalendarService.getEvents(req.params.id, member.role, []);
    res.status(200).json(new ApiResponse(200, events, 'Events fetched'));
});

export const createCalendarEvent = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    const event = await AcademicCalendarService.createEvent(req.params.id, req.body, req.user.id);
    res.status(201).json(new ApiResponse(201, event, 'Event created'));
});
