import { Request, Response } from 'express';
import mongoose from 'mongoose';
import asyncHandler from '../utils/asyncHandler';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';

import { InstitutionService, sharePicture, CODE_LENGTH } from '../services/institution.service';
import { MembershipService } from '../services/membership.service';
import { InstitutionSettingsService } from '../services/institution-settings.service';
import { InvitationService } from '../services/invitation.service';
import { MembershipApprovalService } from '../services/membership-approval.service';
import { TeacherPermissionService } from '../services/teacher-permission.service';
import { OwnershipTransferService } from '../services/ownership-transfer.service';
import { AcademicCalendarService } from '../services/academic-calendar.service';
import { NotifyService } from '../services/notify.service';

import crypto from 'crypto';
import AuditLog from '../models/AuditLog';
import InstitutionMember from '../models/InstitutionMember';

import Institution from '../models/Institution';
import InstitutionJoinRequest from '../models/InstitutionJoinRequest';
import Class from '../models/Class';
import Subject from '../models/Subject';
import User from '../models/User';
import { renderEmail, sendMail } from '../utils/mailer';
import { deleteImageByUrl } from '../utils/cloudinary';
import { ADMINS, ALL, institutionFor, memberWith, permissionsOf, PERMISSIONS, requireMember, SHUT, STAFF, teacherPermissions, titleOf } from '../utils/membership';
import EducatorProfile from '../models/EducatorProfile';
import Exam from '../modules/exam/models/Exam';
import ExamResult from '../modules/exam/models/ExamResult';
import AcademicCalendar from '../models/AcademicCalendar';
import Announcement from '../models/Announcement';
import Attendance from '../models/Attendance';
import { FeesService } from '../services/fees.service';
import { dayOf } from '../utils/day';

const requireAdmin = (institutionId: string, userId: string) => requireMember(institutionId, userId, ADMINS);
const requireOwner = (institutionId: string, userId: string) => requireMember(institutionId, userId, ['Owner']);

// Everything a person may set on an institution. Status, owner and join codes are never taken from a request.
const DETAILS = ['name', 'description', 'institutionType', 'website', 'email', 'phone', 'address', 'country', 'state', 'city', 'postalCode', 'director'];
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
    else if (String(req.body.removeBanner) === 'true') data.banner = '';
    return data;
};

export const getDashboardData = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    await requireAdmin(id, req.user.id);
    const active = { institutionId: id, status: 'Active' };
    const pending = MembershipApprovalService.needsAnswer(id);
    const weekAgo = new Date(Date.now() - 7 * 86400_000);
    const now = new Date();
    const today = dayOf();
    const [
        totalMembers,
        totalTeachers,
        totalStudents,
        newThisWeek,
        classes,
        totalSubjects,
        pendingRequests,
        oldest,
        todaySheets,
        holidayDoc,
        publishedExams,
        upcomingExams,
        recentMembers,
        recentNotices,
        recentExams,
        recentClasses
    ] = await Promise.all([
        InstitutionMember.countDocuments(active),
        InstitutionMember.countDocuments({ ...active, role: 'Teacher' }),
        InstitutionMember.countDocuments({ ...active, role: 'Student' }),
        InstitutionMember.countDocuments({ ...active, joinedAt: { $gte: weekAgo } }),
        Class.find({ institutionId: id }).select('name attendanceBy students guestStudents subjects createdAt').lean(),
        Subject.countDocuments({ institutionId: id }),
        InstitutionJoinRequest.countDocuments(pending),
        InstitutionJoinRequest.findOne(pending).sort({ createdAt: 1 }).select('createdAt'),
        Attendance.find({ institutionId: id, day: today }).select('classId subjectId marks').lean(),
        AcademicCalendar.findOne({ institutionId: id, eventType: 'Holiday', date: { $lte: new Date(`${today}T23:59:59.999Z`) }, $or: [{ endDate: { $gte: new Date(`${today}T00:00:00.000Z`) } }, { date: { $gte: new Date(`${today}T00:00:00.000Z`) } }] }).select('title').lean(),
        Exam.countDocuments({ institutionId: id, status: 'published', blocked: { $ne: true } }),
        Exam.countDocuments({
            institutionId: id,
            status: 'published',
            blocked: { $ne: true },
            $or: [{ 'publishSettings.startAt': { $gte: now } }, { scheduledAt: { $gte: now } }]
        }),
        InstitutionMember.find(active).sort({ joinedAt: -1 }).limit(4).populate('userId', 'displayName').lean(),
        Announcement.find({ institutionId: id }).sort({ createdAt: -1 }).limit(4).populate('authorId', 'displayName').lean(),
        Exam.find({ institutionId: id, status: 'published', blocked: { $ne: true } }).sort({ updatedAt: -1 }).limit(4).select('title updatedAt').lean(),
        Class.find({ institutionId: id }).sort({ createdAt: -1 }).limit(4).select('name createdAt').lean()
    ]);

    // Today's operational attendance coverage (sheets marked vs expected + absent count; no blended %)
    let sheetsTotal = 0;
    for (const k of classes as any[]) {
        const classCount = (k.students?.length ?? 0) + (k.guestStudents?.length ?? 0);
        if (k.attendanceBy === 'subject') {
            for (const sub of k.subjects ?? []) {
                const subCount = sub.mode === 'elective' ? (sub.students?.length ?? 0) : classCount;
                if (subCount > 0) sheetsTotal++;
            }
        } else if (classCount > 0) {
            sheetsTotal++;
        }
    }
    let absent = 0;
    for (const sh of todaySheets as any[]) {
        for (const m of sh.marks ?? []) {
            if (m.mark === 'A') absent++;
        }
    }
    const todayAttendance = {
        today,
        holiday: (holidayDoc as any)?.title ?? null,
        sheetsTotal,
        sheetsTaken: todaySheets.length,
        absent
    };

    // Fees snapshot (safe fallback if caller lacks fees permission)
    let feesSummary: { thisMonth: number; outstanding: number; overdue: number; toConfirm: number } | null = null;
    try {
        const fo: any = await FeesService.overview(id, req.user.id);
        feesSummary = {
            thisMonth: fo.thisMonth ?? 0,
            outstanding: fo.outstanding ?? 0,
            overdue: fo.overdue ?? 0,
            toConfirm: fo.claims?.length ?? 0
        };
    } catch {
        feesSummary = null;
    }

    // Curated campus feed: real academic & people events only (no noisy config/policy updates)
    const feed: { _id: string; kind: 'member' | 'notice' | 'exam' | 'class'; label: string; by: string; at: Date }[] = [
        ...(recentMembers as any[]).map((m) => ({
            _id: `m-${m._id}`,
            kind: 'member' as const,
            label: `${m.userId?.displayName ?? 'Someone'} joined as ${m.role === 'Institution Admin' ? 'Admin' : m.role}`,
            by: '',
            at: m.joinedAt ?? m.createdAt ?? now
        })),
        ...(recentNotices as any[]).map((n) => ({
            _id: `n-${n._id}`,
            kind: 'notice' as const,
            label: n.title,
            by: n.authorId?.displayName ?? 'Notice',
            at: n.createdAt ?? now
        })),
        ...(recentExams as any[]).map((e) => ({
            _id: `e-${e._id}`,
            kind: 'exam' as const,
            label: `Exam published: ${e.title}`,
            by: 'Exams',
            at: e.updatedAt ?? now
        })),
        ...(recentClasses as any[]).map((c) => ({
            _id: `c-${c._id}`,
            kind: 'class' as const,
            label: `Class opened: ${c.name}`,
            by: 'Classes',
            at: c.createdAt ?? now
        }))
    ]
        .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
        .slice(0, 6);

    res.status(200).json(new ApiResponse(200, {
        stats: { totalMembers, totalTeachers, totalStudents, newThisWeek, totalClasses: classes.length, totalSubjects, pendingRequests },
        oldestRequestAt: oldest?.createdAt ?? null,
        todayAttendance,
        academicPulse: { publishedExams, upcomingExams },
        feesSummary,
        recentActivity: feed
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
            institution: institutionFor(m.institutionId, permissionsOf(m.institutionId, m)), role: m.role, title: titleOf(m.institutionId, m),
            state: 'member', since: m.joinedAt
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
    const permissions = isPlatformAdmin ? ALL : permissionsOf(institution, member);
    res.status(200).json(new ApiResponse(200, {
        ...institutionFor(institution, permissions), myRole: member?.role ?? null, myPermissions: permissions
    }, 'Institution fetched successfully'));
});

export const updateInstitution = asyncHandler(async (req: Request, res: Response) => {
    await memberWith(req.params.id, req.user.id, 'settings');
    const data = readDetails(req);
    if (data.name === '') throw new ApiError(400, 'Give your institution a name');
    const before = await InstitutionService.getInstitution(req.params.id);
    const institution = await InstitutionService.updateInstitution(req.params.id, data);
    if (data.logo !== undefined) await sharePicture.fromInstitution(before.ownerId, data.logo);
    if (data.logo !== undefined && before.logo && before.logo !== data.logo) await deleteImageByUrl(before.logo);
    if (data.banner !== undefined && before.banner && before.banner !== data.banner) await deleteImageByUrl(before.banner);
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
        action: req.body.approve ? 'APPROVE_INSTITUTION' : 'REJECT_INSTITUTION',
        details: { note, text: `${req.body.approve ? 'Approved' : 'Did not approve'} ${institution.name}${note ? `: ${note}` : ''}` }
    });
    const owner = await User.findById(institution.ownerId).select('email');
    if (owner) {
        const approved = !!req.body.approve;
        const text = approved
            ? `${institution.name} is approved. You can now share your join codes from the app.`
            : `${institution.name} was not approved.${note ? `\n\nReason: ${note}` : ''}`;
        const html = approved
            ? renderEmail({
                eyebrow: 'Approved',
                eyebrowBg: '#86E28F',
                heading: `${institution.name} is now live!`,
                intro: 'Your institution has been approved on Mindoviaa and is ready to welcome students and teachers.',
                calloutLabel: 'Status',
                calloutText: 'Active · Ready to use',
                calloutBg: '#E3F6EA',
                steps: [
                    'Share your student and teacher join codes from Home',
                    'Create your classes and choose class-wise or subject-wise attendance',
                    'Add subjects, timetable, notices, and calendar events'
                ]
            })
            : renderEmail({
                eyebrow: 'Update',
                eyebrowBg: '#FF9B85',
                heading: 'About your institution request',
                intro: `We reviewed your request for ${institution.name} and could not approve it at this time.`,
                calloutLabel: note ? 'Reason' : undefined,
                calloutText: note || undefined,
                calloutBg: '#FFF1EE',
                note: 'You can update the details and submit a new request from the Mindoviaa app.'
            });
        sendMail(owner.email, approved ? 'Your institution is approved' : 'About your institution', text, html).catch(() => {});
    }
    res.status(200).json(new ApiResponse(200, { _id: institution._id, status: institution.status }, 'Decision saved'));
});

export const updateSettings = asyncHandler(async (req: Request, res: Response) => {
    await memberWith(req.params.id, req.user.id, 'settings');
    const institution = await InstitutionSettingsService.updateSettings(req.params.id, req.body, req.user.id);
    res.status(200).json(new ApiResponse(200, institution, 'Settings updated successfully'));
});

/**
 * Finds what a join code opens and checks the person can still use it.
 * A code is an institution's student or teacher code, or the code of a class. A class code takes a
 * student into the institution and into that class in one step; for someone already in the institution
 * it is just the way into the class.
 */
const findByCode = async (rawCode: unknown, user: { id: string; globalRole?: string }) => {
    // An institution account runs its own institution and is not a student or teacher anywhere else.
    if (user.globalRole === 'Institution Admin') throw new ApiError(403, 'An institution account cannot join another institution.');
    const userId = user.id;
    const code = String(rawCode || '').trim().toUpperCase();
    if (code.length !== CODE_LENGTH || !/^[A-Z0-9]+$/.test(code)) throw new ApiError(400, `Join codes have ${CODE_LENGTH} letters and numbers`);
    let institution = await Institution.findOne({
        status: 'Active', joinCodeStatus: 'Active', $or: [{ studentJoinCode: code }, { teacherJoinCode: code }]
    });
    let cls: any = null;
    if (!institution) {
        cls = await Class.findOne({ classCode: code, joining: 'code' });
        institution = cls ? await Institution.findOne({ _id: cls.institutionId, status: 'Active' }) : null;
    }
    if (!institution) throw new ApiError(404, 'No institution or class has that code');
    const role = cls || institution.studentJoinCode === code ? 'Student' : 'Teacher';
    const member = await InstitutionMember.findOne({ institutionId: institution._id, userId });
    if (member) {
        if (!cls) throw new ApiError(400, 'You are already a member here');
        if (member.status !== 'Active' || member.role !== 'Student') throw new ApiError(400, 'A class code is for students');
        if (cls.students.some((x: any) => String(x) === userId)) throw new ApiError(400, 'You are already in this class');
        return { institution, role, instant: true, cls, member };
    }
    if (await InstitutionJoinRequest.exists({ institution: institution._id, user: userId, status: 'Pending' })) {
        throw new ApiError(400, 'You already asked to join. An admin has to answer.');
    }
    const instant = role === 'Student' && institution.settings?.studentJoining === 'Auto Approve';
    return { institution, role, instant, cls, member: null };
};

/** An open, public institution that this person can ask to join without a code. */
const findPublic = async (institutionId: unknown, user: { id: string; globalRole?: string }) => {
    if (user.globalRole === 'Institution Admin') throw new ApiError(403, 'An institution account cannot join another institution.');
    const institution = mongoose.isValidObjectId(String(institutionId)) ? await Institution.findOne({ _id: institutionId, status: 'Active' }) : null;
    if (!institution || institution.settings?.visibility === 'Private') throw new ApiError(404, 'Institution not found');
    if (await InstitutionMember.exists({ institutionId: institution._id, userId: user.id })) throw new ApiError(400, 'You are already a member here');
    if (await InstitutionJoinRequest.exists({ institution: institution._id, user: user.id, status: 'Pending' })) {
        throw new ApiError(400, 'You already asked to join. An admin has to answer.');
    }
    // Without a code the account says what the person is, and somebody always has to say yes.
    return { institution, role: user.globalRole === 'Teacher' ? 'Teacher' : 'Student', instant: false, cls: null as any, member: null as any };
};

const namesOf = async (ids: string[]) =>
    ids.length ? (await Institution.find({ _id: { $in: ids } }).select('name')).map((i: any) => i.name as string) : [];

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Public institutions the person is not in yet, by name or city. */
export const discover = asyncHandler(async (req: Request, res: Response) => {
    const q = String(req.query.q ?? '').trim().slice(0, 60);
    const [mine, asked] = await Promise.all([
        InstitutionMember.find({ userId: req.user.id }).select('institutionId'),
        InstitutionJoinRequest.find({ user: req.user.id, status: 'Pending' }).select('institution')
    ]);
    const filter: any = {
        status: 'Active', 'settings.visibility': { $ne: 'Private' },
        _id: { $nin: [...mine.map((m: any) => m.institutionId), ...asked.map((r: any) => r.institution)] }
    };
    const words = q ? [{ name: new RegExp(escapeRegex(q), 'i') }, { city: new RegExp(escapeRegex(q), 'i') }] : null;
    if (words) filter.$or = words;
    // The ones already asked come first, private ones included, so a request is never lost from sight.
    const askedIds = asked.map((r: any) => String(r.institution));
    const waiting = await Institution.find({ _id: { $in: askedIds }, ...(words ? { $or: words } : {}) }).sort({ name: 1 }).select('name logo institutionType city');
    const others = await Institution.find(filter).sort({ name: 1 }).limit(40).select('name logo institutionType city');
    const list = [...waiting, ...others];
    const counts = await InstitutionMember.aggregate([
        { $match: { institutionId: { $in: list.map((i: any) => i._id) }, status: 'Active', role: 'Student' } },
        { $group: { _id: '$institutionId', n: { $sum: 1 } } }
    ]);
    res.status(200).json(new ApiResponse(200, list.map((i: any) => ({
        _id: i._id, name: i.name, logo: i.logo, institutionType: i.institutionType, city: i.city ?? '',
        state: askedIds.includes(String(i._id)) ? 'requested' : 'none',
        students: counts.find((x: any) => String(x._id) === String(i._id))?.n ?? 0
    })), 'Institutions found'));
});

const person = (u: any) => ({ _id: u._id, displayName: u.displayName, avatar: u.avatar });
/** An institution account stands for the institution. It is not one of its people. */
const isPerson = (u: any) => !!u && u.globalRole !== 'Institution Admin';

/**
 * The institution's own page: what anyone reads before deciding to join, and what members open as "About".
 * A private institution shows it only to its members, to people it has a request from, and to someone holding one of its codes.
 */
export const getProfile = asyncHandler(async (req: Request, res: Response) => {
    const institution = mongoose.isValidObjectId(req.params.id) ? await Institution.findById(req.params.id) : null;
    if (!institution) throw new ApiError(404, 'Institution not found');
    const id = institution._id;
    const [member, request] = await Promise.all([
        InstitutionMember.findOne({ institutionId: id, userId: req.user.id, status: 'Active' }),
        InstitutionJoinRequest.findOne({ institution: id, user: req.user.id, status: 'Pending' })
    ]);
    // With a code: what the code would do, or why it cannot be used.
    let way: any = null, problem = '';
    if (!member && !request && req.user.globalRole !== 'Platform Admin') {
        try {
            way = req.query.code ? await findByCode(req.query.code, req.user) : await findPublic(id, req.user);
            if (String(way.institution._id) !== String(id)) way = null;
        } catch (e: any) {
            problem = e.statusCode === 404 ? '' : e.message;
        }
    }
    const open = institution.status === 'Active' && (institution.settings?.visibility !== 'Private' || !!way);
    if (!member && !request && !open && req.user.globalRole !== 'Platform Admin') throw new ApiError(404, 'Institution not found');

    // Closed or suspended: who is in it and its classes are not shown, except to Mindoviaa.
    const shut = SHUT.includes(institution.status) && req.user.globalRole !== 'Platform Admin';
    const [staff, students, classes] = await Promise.all([
        InstitutionMember.find(shut ? { _id: null } : { institutionId: id, status: 'Active', role: { $in: STAFF } }).sort({ joinedAt: 1 }).populate('userId', 'displayName avatar globalRole'),
        InstitutionMember.countDocuments({ institutionId: id, status: 'Active', role: 'Student' }),
        Class.find(shut ? { _id: null } : { institutionId: id }).sort({ name: 1 }).populate('teacherId', 'displayName globalRole')
    ]);
    // The owner first, then admins, then teachers by name.
    const rank = (m: any) => ADMINS.indexOf(m.role) + 1 || 3;
    const people = staff.filter((m: any) => isPerson(m.userId))
        .sort((x: any, y: any) => rank(x) - rank(y) || x.userId.displayName.localeCompare(y.userId.displayName));
    const owner: any = staff.find((m: any) => m.role === 'Owner');
    const my = member
        ? { state: 'member', role: member.role, title: titleOf(institution, member), since: member.joinedAt, owner: member.role === 'Owner' }
        : request
            ? { state: 'requested', role: request.role, since: request.createdAt, waitingFor: await MembershipApprovalService.waitingFor(request) }
            : {
                state: 'none', canJoin: !!way, problem, role: way?.role ?? null, instant: !!way?.instant, className: way?.cls?.name ?? '',
                alsoAsks: way?.role === 'Teacher' ? await namesOf(await MembershipApprovalService.teachingAt(req.user.id, id)) : []
            };
    res.status(200).json(new ApiResponse(200, {
        ...institutionFor(institution),
        director: institution.director || (isPerson(owner?.userId) ? owner.userId.displayName : ''),
        stats: { students, teachers: people.length, classes: classes.length },
        people: people.slice(0, 30).map((m: any) => ({ ...person(m.userId), title: titleOf(institution, m) })),
        // Classes are listed when the institution shows them to its students.
        classes: institution.settings?.showClasses === false ? [] : classes.map((c: any) => ({
            _id: c._id, name: c.name, section: c.section ?? '', joining: c.joining ?? 'closed',
            teacher: isPerson(c.teacherId) ? c.teacherId.displayName : ''
        })),
        my
    }, 'Institution page'));
});

export const validateJoinCode = asyncHandler(async (req: Request, res: Response) => {
    const { institution, role, instant, cls, member } = await findByCode(req.query.code, req.user);
    res.status(200).json(new ApiResponse(200, {
        institutionId: institution._id,
        institutionName: institution.name,
        institutionType: institution.institutionType,
        logo: institution.logo,
        role,
        instant,
        className: cls?.name ?? '',
        // Already in the institution: the code only adds the class.
        member: !!member,
        alsoAsks: role === 'Teacher' ? await namesOf(await MembershipApprovalService.teachingAt(req.user.id, institution._id)) : []
    }, 'Join code valid'));
});

/** Joins, or asks to join: with a code (joinCode), or a public institution by its id. */
export const joinInstitution = asyncHandler(async (req: Request, res: Response) => {
    const { institution, role, instant, cls, member } = req.body.joinCode
        ? await findByCode(req.body.joinCode, req.user)
        : await findPublic(req.body.institutionId, req.user);
    if (member || instant) {
        if (!member) {
            await InstitutionMember.create({ institutionId: institution._id, userId: req.user.id, role, status: 'Active' }).catch((e: any) => {
                if (e?.code !== 11000) throw e; // pressed twice: they are in already
            });
        }
        if (cls) await Class.updateOne({ _id: cls._id }, { $addToSet: { students: req.user.id } });
    } else {
        await MembershipApprovalService.createRequest(institution, req.user.id, role, req.body.submittedData, cls?._id);
    }
    const state = member || instant ? 'member' : 'requested';
    res.status(201).json(new ApiResponse(201, { institutionId: institution._id, state, classId: cls?._id ?? null }, state === 'member' ? 'You joined' : 'Request sent'));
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
    await memberWith(req.params.id, req.user.id, 'settings');
    if (!['S', 'T'].includes(req.body.type)) throw new ApiError(400, 'Choose which code to change');
    const code = await InvitationService.regenerateCode(req.params.id, req.body.type, req.user.id);
    res.status(200).json(new ApiResponse(200, { code }, 'Code regenerated successfully'));
});

export const toggleJoinCodeStatus = asyncHandler(async (req: Request, res: Response) => {
    await memberWith(req.params.id, req.user.id, 'settings');
    if (!['Active', 'Disabled'].includes(req.body.status)) throw new ApiError(400, 'Choose on or off');
    const status = await InvitationService.toggleCodeStatus(req.params.id, req.body.status, req.user.id);
    res.status(200).json(new ApiResponse(200, { status }, 'Code status updated successfully'));
});

// Join Requests
export const getRequests = asyncHandler(async (req: Request, res: Response) => {
    await memberWith(req.params.id, req.user.id, 'requests');
    const requests = await MembershipApprovalService.getPendingRequests(req.params.id);
    res.status(200).json(new ApiResponse(200, requests, 'Requests fetched successfully'));
});

export const approveRequest = asyncHandler(async (req: Request, res: Response) => {
    await memberWith(req.params.id, req.user.id, 'requests');
    const result = await MembershipApprovalService.approveRequest(req.params.requestId, req.params.id, req.user.id);
    res.status(200).json(new ApiResponse(200, result, result.joined ? 'Approved. They are in.' : 'Approved. Still waiting for others.'));
});

export const rejectRequest = asyncHandler(async (req: Request, res: Response) => {
    await memberWith(req.params.id, req.user.id, 'requests');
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
/** The people of the institution. The institution's own account is not one of them. */
export const getMembers = asyncHandler(async (req: Request, res: Response) => {
    const { institution, can } = await memberWith(req.params.id, req.user.id);
    const members = await InstitutionMember.find({ institutionId: req.params.id, status: 'Active' })
        .populate('userId', `displayName username avatar globalRole${can('members') ? ' email' : ''}`);
    res.status(200).json(new ApiResponse(200, members.filter((m: any) => isPerson(m.userId)).map((m: any) => ({
        _id: m._id, role: m.role, title: titleOf(institution, m), joinedAt: m.joinedAt,
        userId: { _id: m.userId._id, displayName: m.userId.displayName, username: m.userId.username, avatar: m.userId.avatar, email: m.userId.email }
    })), 'Members fetched successfully'));
});

/** One person in the institution: who they are here, their classes, and what the caller may do with them. */
export const getMember = asyncHandler(async (req: Request, res: Response) => {
    const { institution, member: me, can, viewer } = await memberWith(req.params.id, req.user.id);
    const target: any = mongoose.isValidObjectId(req.params.memberId)
        ? await InstitutionMember.findOne({ institutionId: institution._id, userId: req.params.memberId, status: 'Active' })
            .populate('userId', 'displayName username avatar email globalRole')
        : null;
    if (!target || !isPerson(target.userId)) throw new ApiError(404, 'Member not found');
    const uid = target.userId._id;
    const self = String(uid) === req.user.id;
    const student = target.role === 'Student';
    const staffLooking = STAFF.includes(me.role);
    const classes = await Class.find({ institutionId: institution._id, ...(student ? { students: uid } : { $or: [{ teacherId: uid }, { 'subjects.teacherId': uid }] }) })
        .sort({ name: 1 });
    // A student sees which of their own classes another student is in, not the rest.
    const shown = student && !staffLooking && !self ? classes.filter((c: any) => c.students.some((x: any) => String(x) === req.user.id)) : classes;

    const data: any = {
        _id: uid, displayName: target.userId.displayName, username: target.userId.username, avatar: target.userId.avatar,
        role: target.role, title: titleOf(institution, target), joinedAt: target.joinedAt,
        email: can('members') || self ? target.userId.email : undefined,
        classes: shown.map((c: any) => ({
            _id: c._id, name: c.name,
            // For a teacher: the subjects they take in it, or none when the class is theirs.
            subjects: student ? [] : c.subjects.filter((x: any) => String(x.teacherId) === String(uid)).map((x: any) => x.name),
            own: !student && String(c.teacherId) === String(uid)
        }))
    };
    if (!student) {
        const profile: any = await EducatorProfile.findOne({ userId: uid }).select('title tagline biography subjects qualifications experiences');
        if (profile) {
            data.about = {
                title: profile.title ?? '', tagline: profile.tagline ?? '', biography: profile.biography ?? '', subjects: profile.subjects ?? [],
                qualifications: (profile.qualifications ?? []).map((q: any) => [q.degree, q.institution, q.year].filter(Boolean).join(', '))
            };
        }
    } else if (staffLooking || self) {
        // How the student has done in this institution's exams, from the marks that are out.
        const exams = await Exam.find({ institutionId: institution._id, visibility: 'institution' }).select('_id');
        const results = await ExamResult.find({ userId: uid, examId: { $in: exams.map((e: any) => e._id) }, setAside: { $ne: true }, ...(staffLooking ? {} : { published: true }) })
            .select('totalScore maxScore');
        const scored = results.filter((r: any) => r.maxScore > 0);
        data.exams = {
            taken: results.length,
            average: scored.length ? Math.round(scored.reduce((sum: number, r: any) => sum + Math.max(0, r.totalScore) / r.maxScore, 0) / scored.length * 100) : null
        };
    }
    const owner = me.role === 'Owner';
    const notOwner = target.role !== 'Owner' && !self && !viewer;
    data.can = {
        // Admins are removed, made and unmade by the owner alone.
        remove: notOwner && can('members') && (owner || target.role !== 'Institution Admin'),
        // Admins are no longer made; one from before can be turned back into a teacher.
        admin: notOwner && owner && target.role === 'Institution Admin',
        role: notOwner && can('roles') && target.role === 'Teacher',
        // Whose attendance and fees they may look at.
        attendance: student && (can('attendance.manage') || can('classes.all') || (staffLooking && classes.some((c: any) => [c.teacherId, ...c.subjects.map((x: any) => x.teacherId)].some((x) => String(x) === req.user.id)))),
        fees: student && can('fees')
    };
    if (data.can.role) {
        data.roleId = target.roleId ?? null;
        data.roles = institution.roles.filter((r: any) => !r.builtIn).map((r: any) => ({ _id: r._id, name: r.name }));
    }
    res.status(200).json(new ApiResponse(200, data, 'Member fetched'));
});

export const removeMember = asyncHandler(async (req: Request, res: Response) => {
    const target = await InstitutionMember.findOne({ institutionId: req.params.id, userId: req.params.memberId });
    if (req.params.memberId !== req.user.id) {
        const { member: me } = await memberWith(req.params.id, req.user.id, 'members');
        if (target?.role === 'Institution Admin' && me.role !== 'Owner') throw new ApiError(403, 'Only the owner can remove an admin');
    }
    if (!target) throw new ApiError(404, 'Member not found');
    if (target.role === 'Owner') throw new ApiError(400, 'The owner cannot be removed. Transfer ownership first.');
    await MembershipService.removeMember(req.params.id, req.params.memberId);
    // They leave the institution's classes with it.
    await Class.updateMany({ institutionId: req.params.id }, { $pull: { students: req.params.memberId } });
    // A subject they taught goes back to the class teacher.
    for (const cls of await Class.find({ institutionId: req.params.id, 'subjects.teacherId': req.params.memberId })) {
        for (const s of cls.subjects) if (String(s.teacherId) === req.params.memberId) s.teacherId = cls.teacherId;
        await cls.save();
    }
    await MembershipApprovalService.recheck(req.params.memberId, req.user.id);
    res.status(200).json(new ApiResponse(200, null, 'Member removed successfully'));
});

/**
 * Changes what a member is here.
 * role: only the owner makes or unmakes an admin, so an admin cannot lock the owner out.
 * roleId: someone who manages roles gives a teacher one of the institution's roles, or (null) takes it away.
 */
export const updateMemberRole = asyncHandler(async (req: Request, res: Response) => {
    const { institution, member: me, permissions } = await memberWith(req.params.id, req.user.id);
    const { role, roleId } = req.body;
    if (role !== undefined && me.role !== 'Owner') throw new ApiError(403, 'Only the owner can change this');
    if (roleId !== undefined && !permissions.includes('roles')) throw new ApiError(403, 'Your role here does not allow this');
    const target = mongoose.isValidObjectId(req.params.memberId)
        ? await InstitutionMember.findOne({ institutionId: institution._id, userId: req.params.memberId, status: 'Active', role: { $ne: 'Owner' } })
        : null;
    if (!target || req.params.memberId === req.user.id) throw new ApiError(404, 'Member not found');
    // The only roles are Owner, Teacher, Student and the ones the institution makes. An admin from before becomes a teacher.
    if (role !== undefined) {
        if (role !== 'Teacher' || target.role !== 'Institution Admin') throw new ApiError(400, 'Choose a valid role');
        target.role = 'Teacher';
    }
    if (roleId !== undefined) {
        if (target.role !== 'Teacher') throw new ApiError(400, 'Roles are for teachers');
        if (!roleId) target.roleId = undefined;
        else {
            const found: any = institution.roles.find((r: any) => String(r._id) === String(roleId) && !r.builtIn);
            if (!found) throw new ApiError(404, 'Role not found');
            if (found.permissions.some((p: string) => !permissions.includes(p))) throw new ApiError(403, 'You cannot give a role that allows more than yours');
            target.roleId = found._id;
        }
    }
    await target.save();
    await MembershipApprovalService.recheck(req.params.memberId, req.user.id);
    res.status(200).json(new ApiResponse(200, { role: target.role, title: titleOf(institution, target) }, 'Member role updated successfully'));
});

/* ---------- roles ---------- */

const MOST_ROLES = 20;
/** A role as sent in: a name, and permissions the caller holds themselves. */
const readRole = (institution: any, body: any, mine: string[], except?: unknown) => {
    const name = String(body.name ?? '').trim();
    if (name.length < 2 || name.length > 40) throw new ApiError(400, 'Give the role a name of 2 to 40 characters');
    if (['owner', 'admin', 'teacher', 'student'].includes(name.toLowerCase())
        || institution.roles.some((r: any) => !r.builtIn && String(r._id) !== String(except) && r.name.toLowerCase() === name.toLowerCase())) {
        throw new ApiError(400, 'There is already a role with that name');
    }
    return { name, permissions: readPermissions(body, mine) };
};
const readPermissions = (body: any, mine: string[]) => {
    const asked = [...new Set<string>((Array.isArray(body.permissions) ? body.permissions : []).map(String))];
    if (asked.some((p) => !ALL.includes(p))) throw new ApiError(400, 'Choose from the list of permissions');
    if (asked.some((p) => !mine.includes(p))) throw new ApiError(403, 'You cannot allow more than your own role allows');
    return asked;
};

/** The list of permissions, what a plain teacher may do, and the roles made here. */
export const getRoles = asyncHandler(async (req: Request, res: Response) => {
    const { institution } = await memberWith(req.params.id, req.user.id, 'roles');
    const holders = await InstitutionMember.aggregate([
        { $match: { institutionId: institution._id, status: 'Active', role: 'Teacher' } }, { $group: { _id: '$roleId', n: { $sum: 1 } } }
    ]);
    const count = (id: unknown) => holders.find((h: any) => String(h._id ?? '') === String(id ?? ''))?.n ?? 0;
    res.status(200).json(new ApiResponse(200, {
        permissions: PERMISSIONS,
        teacher: { permissions: teacherPermissions(institution), members: count(null) },
        roles: institution.roles.filter((r: any) => !r.builtIn).map((r: any) => ({ _id: r._id, name: r.name, permissions: r.permissions, members: count(r._id) }))
    }, 'Roles fetched'));
});

export const createRole = asyncHandler(async (req: Request, res: Response) => {
    const { institution, permissions } = await memberWith(req.params.id, req.user.id, 'roles');
    if (institution.roles.filter((r: any) => !r.builtIn).length >= MOST_ROLES) throw new ApiError(400, `An institution can have ${MOST_ROLES} roles`);
    institution.roles.push(readRole(institution, req.body, permissions) as any);
    await institution.save();
    res.status(201).json(new ApiResponse(201, { _id: institution.roles[institution.roles.length - 1]._id }, 'Role made'));
});

/** Changes a role. The id "teacher" is what every plain teacher may do. */
export const updateRole = asyncHandler(async (req: Request, res: Response) => {
    const { institution, permissions } = await memberWith(req.params.id, req.user.id, 'roles');
    if (req.params.roleId === 'teacher') {
        const set = readPermissions(req.body, permissions);
        const teacher: any = institution.roles.find((r: any) => r.builtIn === 'Teacher');
        if (teacher) teacher.permissions = set;
        else institution.roles.push({ name: 'Teacher', builtIn: 'Teacher', permissions: set } as any);
    } else {
        const role: any = institution.roles.find((r: any) => String(r._id) === req.params.roleId && !r.builtIn);
        if (!role) throw new ApiError(404, 'Role not found');
        Object.assign(role, readRole(institution, req.body, permissions, role._id));
    }
    await institution.save();
    res.status(200).json(new ApiResponse(200, null, 'Role saved'));
});

/** Removes a role. The teachers who had it are plain teachers again. */
export const deleteRole = asyncHandler(async (req: Request, res: Response) => {
    const { institution } = await memberWith(req.params.id, req.user.id, 'roles');
    const role: any = institution.roles.find((r: any) => String(r._id) === req.params.roleId && !r.builtIn);
    if (!role) throw new ApiError(404, 'Role not found');
    institution.roles.pull(role._id);
    await institution.save();
    await InstitutionMember.updateMany({ institutionId: institution._id, roleId: role._id }, { $unset: { roleId: 1 } });
    res.status(200).json(new ApiResponse(200, null, 'Role removed'));
});

// Ownership
export const transferOwnership = asyncHandler(async (req: Request, res: Response) => {
    await requireOwner(req.params.id, req.user.id);
    await OwnershipTransferService.transferOwnership(req.params.id, req.body.newOwnerId, req.user.id, req.body.passwordConfirm);
    res.status(200).json(new ApiResponse(200, null, 'Ownership transferred successfully'));
});

// Calendar
const EVENT_TYPES = ['Lecture', 'Exam', 'Deadline', 'Holiday', 'Workshop', 'Notice', 'Birthday'];

const canPostSharedCalendar = (institution: any, member: any, can: (p: string) => boolean) => {
    if (member.role === 'Owner') return true;
    const roles: string[] | undefined = institution.settings?.calendarPostingRoles;
    if (Array.isArray(roles)) {
        if (member.role === 'Institution Admin') return roles.includes('Institution Admin');
        if (member.role === 'Student') return roles.includes('Student');
        if (member.role === 'Teacher') {
            return member.roleId ? roles.includes(String(member.roleId)) : roles.includes('Teacher');
        }
        return false;
    }
    if (can('calendar.add')) return true;
    const posting = institution.settings?.calendarPosting ?? 'staff';
    return posting === 'everyone' || (posting === 'staff' && member.role !== 'Student');
};

/** Calendar events (institution, class-targeted, recurring birthdays, and caller's own personal events) + posting settings. */
export const getCalendarEvents = asyncHandler(async (req: Request, res: Response) => {
    const { member, institution, can, viewer } = await memberWith(req.params.id, req.user.id);
    const posting = institution.settings?.calendarPosting ?? 'staff';
    const postingRoles: string[] = Array.isArray(institution.settings?.calendarPostingRoles)
        ? institution.settings.calendarPostingRoles
        : posting === 'everyone'
            ? ['Institution Admin', 'Teacher', 'Student', ...(institution.roles ?? []).filter((r: any) => !r.builtIn).map((r: any) => String(r._id))]
            : posting === 'staff'
                ? ['Institution Admin', 'Teacher', ...(institution.roles ?? []).filter((r: any) => !r.builtIn).map((r: any) => String(r._id))]
                : ['Institution Admin'];
    const isAdmin = can('calendar.manage') && !viewer;
    const isStaff = member.role !== 'Student';
    const canPostShared = !viewer && institution.status === 'Active' && canPostSharedCalendar(institution, member, can);
    const [events, classes] = await Promise.all([
        AcademicCalendar.find({
            institutionId: member.institutionId,
            $or: [
                { date: { $gte: new Date(Date.now() - 180 * 86400_000) } },
                { recurringYearly: true },
                { eventType: 'Birthday' }
            ]
        }).sort({ date: 1 }).limit(500),
        Class.find({ institutionId: member.institutionId }).select('name students').lean<any[]>()
    ]);
    const classNames = new Map<string, string>(classes.map((c) => [String(c._id), c.name]));
    const myClasses = new Set(isStaff ? [] : classes.filter((c) => (c.students ?? []).some((s: unknown) => String(s) === req.user.id)).map((c) => String(c._id)));

    const visible = events.filter((e: any) => {
        if (e.visibility === 'Personal') return String(e.createdBy) === req.user.id;
        if (isStaff || isAdmin) return true;
        if (e.visibility === 'Teachers-only') return false;
        if (e.visibility === 'Specific-Classes') {
            return (e.targetClasses ?? []).some((cid: unknown) => myClasses.has(String(cid)));
        }
        return true;
    });

    res.status(200).json(new ApiResponse(200, visible.map((e: any) => ({
        _id: e._id, title: e.title, description: e.description ?? '', eventType: e.eventType, date: e.date,
        recurringYearly: !!(e.recurringYearly || e.eventType === 'Birthday'),
        visibility: e.visibility ?? 'Institution-wide',
        personal: e.visibility === 'Personal',
        targetClasses: (e.targetClasses ?? []).map((id: unknown) => ({ _id: String(id), name: classNames.get(String(id)) ?? '' })).filter((x: any) => x.name),
        mine: e.visibility === 'Personal' ? String(e.createdBy) === req.user.id : isAdmin || String(e.createdBy) === req.user.id,
        canPostShared,
        calendarPosting: posting,
        calendarPostingRoles: postingRoles
    })), 'Events fetched'));
});

export const saveCalendarSettings = asyncHandler(async (req: Request, res: Response) => {
    const { institution } = await memberWith(req.params.id, req.user.id, 'calendar.manage', true);
    if (Array.isArray(req.body.calendarPostingRoles)) {
        const validIds = new Set([
            'Institution Admin',
            'Teacher',
            'Student',
            ...(institution.roles ?? []).filter((r: any) => !r.builtIn).map((r: any) => String(r._id))
        ]);
        const picked = [...new Set<string>(req.body.calendarPostingRoles.map(String).filter((k: string) => validIds.has(k)))];
        await Institution.updateOne({ _id: institution._id }, { $set: { 'settings.calendarPostingRoles': picked } });
        res.status(200).json(new ApiResponse(200, { calendarPostingRoles: picked }, 'Calendar settings saved'));
        return;
    }
    const mode = String(req.body.calendarPosting ?? '');
    if (!['admins', 'staff', 'everyone'].includes(mode)) throw new ApiError(400, 'Choose valid calendar posting roles');
    await Institution.updateOne({ _id: institution._id }, { $set: { 'settings.calendarPosting': mode } });
    res.status(200).json(new ApiResponse(200, { calendarPosting: mode }, 'Calendar settings saved'));
});

/** Adds a personal event (always allowed) or a shared institution/class event (if permitted). */
export const createCalendarEvent = asyncHandler(async (req: Request, res: Response) => {
    const { member, institution, can } = await memberWith(req.params.id, req.user.id, undefined, true);
    const title = String(req.body.title ?? '').trim();
    const description = String(req.body.description ?? '').trim();
    const date = new Date(req.body.date);
    if (!title || title.length > 120) throw new ApiError(400, 'Give the event a title of up to 120 characters');
    if (description.length > 500) throw new ApiError(400, 'The note is too long');
    if (!EVENT_TYPES.includes(req.body.eventType)) throw new ApiError(400, 'Choose what kind of event it is');
    if (isNaN(date.getTime())) throw new ApiError(400, 'Choose a day and time');

    const requestedVisibility = String(req.body.visibility ?? 'Institution-wide');
    const visibility = (['Personal', 'Institution-wide', 'Specific-Classes'].includes(requestedVisibility)
        ? requestedVisibility
        : 'Institution-wide') as 'Personal' | 'Institution-wide' | 'Specific-Classes';

    const canPostShared = canPostSharedCalendar(institution, member, can);

    if (visibility !== 'Personal' && !canPostShared) {
        throw new ApiError(403, 'You can add personal events here. Ask an admin for permission to mark shared events.');
    }

    const rawClasses = Array.isArray(req.body.targetClasses)
        ? [...new Set<string>(req.body.targetClasses.map(String).filter((id: string) => mongoose.isValidObjectId(id)))]
        : [];
    const matchedClasses: any[] = visibility === 'Specific-Classes' && rawClasses.length
        ? await Class.find({ _id: { $in: rawClasses }, institutionId: member.institutionId }).select('name students')
        : [];
    const targetClasses = matchedClasses.map((c) => c._id);

    const event = await AcademicCalendarService.createEvent(
        req.params.id,
        { title, description, eventType: req.body.eventType, date, recurringYearly: req.body.eventType === 'Birthday', visibility, targetClasses },
        req.user.id
    );

    const dayLabel = date.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
    if (visibility === 'Personal') {
        await NotifyService.send([req.user.id], {
            kind: 'class', title: `Personal reminder: ${title}`, body: dayLabel,
            screen: 'spaceSection', params: { id: String(member.institutionId), part: 'Calendar' }
        });
    } else {
        const recipients = visibility === 'Specific-Classes' && matchedClasses.length
            ? [...new Set(matchedClasses.flatMap((c) => c.students.map(String)))]
            : await NotifyService.membersOf(member.institutionId);
        await NotifyService.send(recipients, {
            kind: 'class', title: `Calendar: ${title}`, body: dayLabel,
            screen: 'spaceSection', params: { id: String(member.institutionId), part: 'Calendar' }
        }, req.user.id);
    }

    res.status(201).json(new ApiResponse(201, { _id: event._id }, 'Event added'));
});

export const deleteCalendarEvent = asyncHandler(async (req: Request, res: Response) => {
    const { member, can } = await memberWith(req.params.id, req.user.id);
    const event = mongoose.isValidObjectId(req.params.eventId) ? await AcademicCalendar.findOne({ _id: req.params.eventId, institutionId: member.institutionId }) : null;
    if (!event) throw new ApiError(404, 'Event not found');
    const isPersonal = event.visibility === 'Personal';
    if (isPersonal ? String(event.createdBy) !== req.user.id : (!can('calendar.manage') && String(event.createdBy) !== req.user.id)) {
        throw new ApiError(403, 'Only the person who added it or an admin can delete it');
    }
    await AcademicCalendarService.deleteEvent(req.params.eventId, req.params.id, req.user.id);
    res.status(200).json(new ApiResponse(200, null, 'Event deleted'));
});
