import { Request, Response } from 'express';
import mongoose from 'mongoose';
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

import crypto from 'crypto';
import AuditLog from '../models/AuditLog';
import InstitutionMember from '../models/InstitutionMember';

import Institution from '../models/Institution';
import InstitutionJoinRequest from '../models/InstitutionJoinRequest';
import Class from '../models/Class';
import Subject from '../models/Subject';
import User from '../models/User';
import { sendMail } from '../utils/mailer';
import { deleteImageByUrl } from '../utils/cloudinary';
import { ADMINS, institutionFor, requireMember, requireOpenMember, STAFF } from '../utils/membership';
import AcademicCalendar from '../models/AcademicCalendar';

const requireAdmin = (institutionId: string, userId: string) => requireMember(institutionId, userId, ADMINS);
const requireOwner = (institutionId: string, userId: string) => requireMember(institutionId, userId, ['Owner']);

// Everything a person may set on an institution. Status, owner and join codes are never taken from a request.
const DETAILS = ['name', 'description', 'institutionType', 'website', 'email', 'phone', 'address', 'country', 'state', 'city', 'postalCode'];
const readDetails = (req: Request) => {
    const data: any = {};
    for (const key of DETAILS) {
        if (req.body[key] === undefined) continue;
        data[key] = String(req.body[key]).trim();
        if (data[key].length > (key === 'description' ? 1000 : 200)) throw new ApiError(400, `The ${key} is too long`);
    }
    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    if (files?.logo?.[0]?.path) data.logo = files.logo[0].path;
    else if (String(req.body.removeLogo) === 'true') data.logo = '';
    if (files?.banner?.[0]?.path) data.banner = files.banner[0].path;
    return data;
};

export const getDashboardData = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    await requireAdmin(id, req.user.id);
    const active = { institutionId: id, status: 'Active' };
    const pending = MembershipApprovalService.needsAnswer(id);
    const weekAgo = new Date(Date.now() - 7 * 86400_000);
    const [totalMembers, totalTeachers, totalStudents, newThisWeek, totalClasses, totalSubjects, pendingRequests, oldest, latest] = await Promise.all([
        InstitutionMember.countDocuments(active),
        InstitutionMember.countDocuments({ ...active, role: 'Teacher' }),
        InstitutionMember.countDocuments({ ...active, role: 'Student' }),
        InstitutionMember.countDocuments({ ...active, joinedAt: { $gte: weekAgo } }),
        Class.countDocuments({ institutionId: id }),
        Subject.countDocuments({ institutionId: id }),
        InstitutionJoinRequest.countDocuments(pending),
        InstitutionJoinRequest.findOne(pending).sort({ createdAt: 1 }).select('createdAt'),
        InstitutionMember.find(active).sort({ joinedAt: -1 }).limit(5).populate('userId', 'displayName avatar')
    ]);
    res.status(200).json(new ApiResponse(200, {
        stats: { totalMembers, totalTeachers, totalStudents, newThisWeek, totalClasses, totalSubjects, pendingRequests },
        oldestRequestAt: oldest?.createdAt ?? null,
        recentMembers: latest.filter((m: any) => m.userId).map((m: any) => ({ name: m.userId.displayName, avatar: m.userId.avatar, role: m.role, joinedAt: m.joinedAt }))
    }, 'Institution dashboard fetched successfully'));
});

/** Everything the person belongs to or has asked to join. */
export const getMemberships = asyncHandler(async (req: Request, res: Response) => {
    const [members, requests] = await Promise.all([
        InstitutionMember.find({ userId: req.user.id, status: 'Active' }).populate('institutionId'),
        InstitutionJoinRequest.find({ user: req.user.id, status: 'Pending' }).populate('institution')
    ]);
    const list = [
        ...members.filter((m: any) => m.institutionId).map((m: any) => ({
            institution: institutionFor(m.institutionId, m.role), role: m.role, state: 'member', since: m.joinedAt
        })),
        ...await Promise.all(requests.filter((r: any) => r.institution).map(async (r: any) => ({
            institution: institutionFor(r.institution), role: r.role, state: 'requested', since: r.createdAt,
            waitingFor: await MembershipApprovalService.waitingFor(r)
        })))
    ];
    res.status(200).json(new ApiResponse(200, list, 'Your institutions'));
});

export const getMyInstitution = asyncHandler(async (req: Request, res: Response) => {
    const member = await InstitutionMember.findOne({ userId: req.user.id, status: 'Active', role: { $in: ADMINS } });
    if (!member) throw new ApiError(404, 'No institution found for this admin');
    const institution = await InstitutionService.getInstitution(member.institutionId.toString());
    res.status(200).json(new ApiResponse(200, institution, 'My institution fetched successfully'));
});

// Anyone can ask for an institution. It stays hidden and cannot take members until a platform admin approves it.
export const createInstitution = asyncHandler(async (req: Request, res: Response) => {
    if (req.user.globalRole === 'Student') throw new ApiError(403, 'A student account cannot open an institution.');
    const data = readDetails(req);
    if (!data.name) throw new ApiError(400, 'Give your institution a name');
    if (!data.institutionType) throw new ApiError(400, 'Choose what kind of place it is');
    const owned = await Institution.findOne({ ownerId: req.user.id, status: { $ne: 'Rejected' } });
    if (owned) throw new ApiError(400, 'You already have an institution.');

    const institution = await InstitutionService.open(req.user.id, {
        ...data, approveStudents: req.body.approveStudents, teachersCanInvite: req.body.teachersCanInvite
    });
    res.status(201).json(new ApiResponse(201, institution, 'Institution sent for approval'));
});

export const getInstitution = asyncHandler(async (req: Request, res: Response) => {
    const institution = await InstitutionService.getInstitution(req.params.id);
    const member = await InstitutionMember.findOne({ institutionId: institution._id, userId: req.user.id, status: 'Active' });
    const isPlatformAdmin = req.user.globalRole === 'Platform Admin';
    if (!member && !isPlatformAdmin && institution.status !== 'Active') throw new ApiError(404, 'Institution not found');
    res.status(200).json(new ApiResponse(200, {
        ...institutionFor(institution, member?.role ?? (isPlatformAdmin ? 'Owner' : undefined)), myRole: member?.role ?? null
    }, 'Institution fetched successfully'));
});

export const updateInstitution = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    const data = readDetails(req);
    if (data.name === '') throw new ApiError(400, 'Give your institution a name');
    const before = await InstitutionService.getInstitution(req.params.id);
    const institution = await InstitutionService.updateInstitution(req.params.id, data);
    if (data.logo !== undefined && before.logo && before.logo !== data.logo) await deleteImageByUrl(before.logo);
    if (data.banner && before.banner) await deleteImageByUrl(before.banner);
    res.status(200).json(new ApiResponse(200, institution, 'Institution updated successfully'));
});

// Platform admin: which institutions are waiting, and the decision.
export const listForReview = asyncHandler(async (req: Request, res: Response) => {
    const list = await Institution.find({ status: String(req.query.status || 'Pending Approval') })
        .sort({ createdAt: 1 }).limit(100).populate('ownerId', 'displayName email');
    res.status(200).json(new ApiResponse(200, list.map((i: any) => ({
        _id: i._id, name: i.name, institutionType: i.institutionType, city: i.city, website: i.website, status: i.status,
        createdAt: i.createdAt, owner: i.ownerId ? { displayName: i.ownerId.displayName, email: i.ownerId.email } : null
    })), 'Institutions fetched'));
});

export const decide = asyncHandler(async (req: Request, res: Response) => {
    if (typeof req.body.approve !== 'boolean') throw new ApiError(400, 'Choose approve or reject');
    const note = String(req.body.note || '').trim().slice(0, 500);
    const institution = await Institution.findOneAndUpdate(
        { _id: req.params.id, status: 'Pending Approval' },
        { status: req.body.approve ? 'Active' : 'Rejected', reviewNote: note || undefined },
        { new: true }
    );
    if (!institution) throw new ApiError(404, 'This institution is not waiting for a decision');
    await AuditLog.create({
        institutionId: institution._id, userId: req.user.id,
        action: req.body.approve ? 'APPROVE_INSTITUTION' : 'REJECT_INSTITUTION', details: { note }
    });
    const owner = await User.findById(institution.ownerId).select('email');
    if (owner) {
        const text = req.body.approve
            ? `${institution.name} is approved. You can now share your join codes from the app.`
            : `${institution.name} was not approved.${note ? `\n\nReason: ${note}` : ''}`;
        sendMail(owner.email, req.body.approve ? 'Your institution is approved' : 'About your institution', text).catch(() => {});
    }
    res.status(200).json(new ApiResponse(200, { _id: institution._id, status: institution.status }, 'Decision saved'));
});

export const updateSettings = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    const institution = await InstitutionSettingsService.updateSettings(req.params.id, req.body, req.user.id);
    res.status(200).json(new ApiResponse(200, institution, 'Settings updated successfully'));
});

/** Finds an open institution by join code and checks the person can still ask to join it. */
const findByCode = async (rawCode: unknown, user: { id: string; globalRole?: string }) => {
    // An institution account runs its own institution and is not a student or teacher anywhere else.
    if (user.globalRole === 'Institution Admin') throw new ApiError(403, 'An institution account cannot join another institution.');
    const userId = user.id;
    const code = String(rawCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) throw new ApiError(400, 'Join codes have 6 letters or numbers');
    const institution = await Institution.findOne({
        status: 'Active', joinCodeStatus: 'Active', $or: [{ studentJoinCode: code }, { teacherJoinCode: code }]
    });
    if (!institution) throw new ApiError(404, 'No institution has that code');
    if (await InstitutionMember.exists({ institutionId: institution._id, userId })) {
        throw new ApiError(400, 'You are already a member here');
    }
    if (await InstitutionJoinRequest.exists({ institution: institution._id, user: userId, status: 'Pending' })) {
        throw new ApiError(400, 'You already asked to join. An admin has to answer.');
    }
    const role = institution.studentJoinCode === code ? 'Student' : 'Teacher';
    const instant = role === 'Student' && institution.settings?.studentJoining === 'Auto Approve';
    return { institution, role, instant };
};

const namesOf = async (ids: string[]) =>
    ids.length ? (await Institution.find({ _id: { $in: ids } }).select('name')).map((i: any) => i.name as string) : [];

export const validateJoinCode = asyncHandler(async (req: Request, res: Response) => {
    const { institution, role, instant } = await findByCode(req.query.code, req.user);
    res.status(200).json(new ApiResponse(200, {
        institutionId: institution._id,
        institutionName: institution.name,
        institutionType: institution.institutionType,
        logo: institution.logo,
        role,
        instant,
        members: await InstitutionMember.countDocuments({ institutionId: institution._id, status: 'Active' }),
        requiredJoiningFields: institution.settings?.requiredJoiningFields || [],
        alsoAsks: role === 'Teacher' ? await namesOf(await MembershipApprovalService.teachingAt(req.user.id, institution._id)) : []
    }, 'Join code valid'));
});

export const joinInstitution = asyncHandler(async (req: Request, res: Response) => {
    const { institution, role, instant } = await findByCode(req.body.joinCode, req.user);
    if (instant) {
        await InstitutionMember.create({ institutionId: institution._id, userId: req.user.id, role, status: 'Active' });
    } else {
        await MembershipApprovalService.createRequest(institution, req.user.id, role, req.body.submittedData);
    }
    res.status(201).json(new ApiResponse(201, { institutionId: institution._id, state: instant ? 'member' : 'requested' }, instant ? 'You joined' : 'Request sent'));
});

export const withdrawJoinRequest = asyncHandler(async (req: Request, res: Response) => {
    const filter: any = { user: req.user.id, status: 'Pending' };
    if (req.query.institutionId) filter.institution = String(req.query.institutionId);
    const result = await InstitutionJoinRequest.findOneAndDelete(filter);
    if (!result) throw new ApiError(404, 'No pending request found');
    res.status(200).json(new ApiResponse(200, null, 'Join request withdrawn successfully'));
});

// Invitations
export const regenerateJoinCode = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    if (!['S', 'T'].includes(req.body.type)) throw new ApiError(400, 'Choose which code to change');
    const code = await InvitationService.regenerateCode(req.params.id, req.body.type, req.user.id);
    res.status(200).json(new ApiResponse(200, { code }, 'Code regenerated successfully'));
});

export const toggleJoinCodeStatus = asyncHandler(async (req: Request, res: Response) => {
    await requireAdmin(req.params.id, req.user.id);
    if (!['Active', 'Disabled'].includes(req.body.status)) throw new ApiError(400, 'Choose on or off');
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
    const result = await MembershipApprovalService.approveRequest(req.params.requestId, req.params.id, req.user.id);
    res.status(200).json(new ApiResponse(200, result, result.joined ? 'Approved. They are in.' : 'Approved. Still waiting for others.'));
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
    const me = await requireMember(req.params.id, req.user.id);
    const members = await MembershipService.getInstitutionMembers(req.params.id, ADMINS.includes(me.role));
    res.status(200).json(new ApiResponse(200, members.filter((m: any) => m.userId), 'Members fetched successfully'));
});

export const removeMember = asyncHandler(async (req: Request, res: Response) => {
    const target = await InstitutionMember.findOne({ institutionId: req.params.id, userId: req.params.memberId });
    if (req.params.memberId !== req.user.id) {
        const me = await requireAdmin(req.params.id, req.user.id);
        if (target?.role === 'Institution Admin' && me.role !== 'Owner') throw new ApiError(403, 'Only the owner can remove an admin');
    }
    if (!target) throw new ApiError(404, 'Member not found');
    if (target.role === 'Owner') throw new ApiError(400, 'The owner cannot be removed. Transfer ownership first.');
    await MembershipService.removeMember(req.params.id, req.params.memberId);
    // They leave the institution's classes with it.
    await Class.updateMany({ institutionId: req.params.id }, { $pull: { students: req.params.memberId } });
    await MembershipApprovalService.recheck(req.params.memberId, req.user.id);
    res.status(200).json(new ApiResponse(200, null, 'Member removed successfully'));
});

export const updateMemberRole = asyncHandler(async (req: Request, res: Response) => {
    // Only the owner hands out or takes away admin rights, so an admin cannot lock the owner out.
    await requireOwner(req.params.id, req.user.id);
    const { role } = req.body;
    if (!['Institution Admin', 'Teacher', 'Student'].includes(role)) throw new ApiError(400, 'Choose a valid role');
    const member = await InstitutionMember.findOneAndUpdate(
        { institutionId: req.params.id, userId: req.params.memberId, role: { $ne: 'Owner' } }, { role }, { new: true }
    );
    if (!member) throw new ApiError(404, 'Member not found');
    await MembershipApprovalService.recheck(req.params.memberId, req.user.id);
    res.status(200).json(new ApiResponse(200, member, 'Member role updated successfully'));
});

// Ownership
export const transferOwnership = asyncHandler(async (req: Request, res: Response) => {
    await requireOwner(req.params.id, req.user.id);
    await OwnershipTransferService.transferOwnership(req.params.id, req.body.newOwnerId, req.user.id, req.body.passwordConfirm);
    res.status(200).json(new ApiResponse(200, null, 'Ownership transferred successfully'));
});

// Calendar
const EVENT_TYPES = ['Lecture', 'Exam', 'Deadline', 'Holiday', 'Workshop', 'Notice'];

/** What is coming up, and the last month, for every member. */
export const getCalendarEvents = asyncHandler(async (req: Request, res: Response) => {
    const member = await requireMember(req.params.id, req.user.id);
    const events = await AcademicCalendar.find({ institutionId: member.institutionId, date: { $gte: new Date(Date.now() - 30 * 86400_000) } })
        .sort({ date: 1 }).limit(300);
    const admin = ADMINS.includes(member.role);
    res.status(200).json(new ApiResponse(200, events.map((e: any) => ({
        _id: e._id, title: e.title, description: e.description ?? '', eventType: e.eventType, date: e.date,
        mine: admin || String(e.createdBy) === req.user.id
    })), 'Events fetched'));
});

/** Staff put dates on the calendar: classes, exams, deadlines, holidays. Everyone in the institution sees them. */
export const createCalendarEvent = asyncHandler(async (req: Request, res: Response) => {
    await requireOpenMember(req.params.id, req.user.id, STAFF);
    const title = String(req.body.title ?? '').trim();
    const description = String(req.body.description ?? '').trim();
    const date = new Date(req.body.date);
    if (!title || title.length > 120) throw new ApiError(400, 'Give the event a title of up to 120 characters');
    if (description.length > 500) throw new ApiError(400, 'The note is too long');
    if (!EVENT_TYPES.includes(req.body.eventType)) throw new ApiError(400, 'Choose what kind of event it is');
    if (isNaN(date.getTime())) throw new ApiError(400, 'Choose a day and time');
    const event = await AcademicCalendarService.createEvent(req.params.id, { title, description, eventType: req.body.eventType, date }, req.user.id);
    res.status(201).json(new ApiResponse(201, { _id: event._id }, 'Event added'));
});

export const deleteCalendarEvent = asyncHandler(async (req: Request, res: Response) => {
    const member = await requireMember(req.params.id, req.user.id, STAFF);
    const event = mongoose.isValidObjectId(req.params.eventId) ? await AcademicCalendar.findOne({ _id: req.params.eventId, institutionId: member.institutionId }) : null;
    if (!event) throw new ApiError(404, 'Event not found');
    if (!ADMINS.includes(member.role) && String(event.createdBy) !== req.user.id) throw new ApiError(403, 'Only the person who added it or an admin can delete it');
    await AcademicCalendarService.deleteEvent(req.params.eventId, req.params.id, req.user.id);
    res.status(200).json(new ApiResponse(200, null, 'Event deleted'));
});
