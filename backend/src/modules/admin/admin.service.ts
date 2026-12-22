import mongoose from 'mongoose';
import User from '../../models/User';
import Session from '../../models/Session';
import Institution from '../../models/Institution';
import InstitutionMember from '../../models/InstitutionMember';
import Class from '../../models/Class';
import Report from '../../models/Report';
import ErrorReport from '../../models/ErrorReport';
import AuditLog from '../../models/AuditLog';
import Exam from '../exam/models/Exam';
import ExamAttempt from '../exam/models/ExamAttempt';
import ApiError from '../../utils/ApiError';
import { sendMail } from '../../utils/mailer';
import { kick } from '../../socket';
import { NotifyService } from '../../services/notify.service';
import { ChatService } from '../chat/chat.service';
import { Platform } from './platform.service';

/*
 * What platform admins do: look after accounts, institutions and exams, answer reports, read error reports,
 * hold the platform's switches and speak to everyone. Every route that reaches this is for platform admins only
 * (`routes/admin.routes.ts`). Everything that changes something is written to the activity log.
 */

const same = (a: unknown, b: unknown) => String(a) === String(b);
const oid = (id: unknown, what = 'Item') => {
    if (!mongoose.isValidObjectId(String(id ?? ''))) throw new ApiError(404, `${what} not found`);
    return String(id);
};
const words = (v: unknown) => String(v ?? '').trim().slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const reasonOf = (v: unknown) => {
    const reason = String(v ?? '').trim();
    if (reason.length < 3 || reason.length > 300) throw new ApiError(400, 'Give a reason of 3 to 300 characters');
    return reason;
};
const real = { emailVerified: true, deletionStatus: 'Active' };
const ROLES = ['Student', 'Teacher', 'Institution Admin', 'Platform Admin'];
const SOLO = 'Solo teacher';
const INSTITUTION_STATES = ['Active', 'Pending Approval', 'Suspended', 'Rejected'];
const mail = (to: string | undefined, subject: string, text: string) => {
    if (to) sendMail(to, subject, text).catch(() => {});
};
const help = async () => {
    const { supportEmail } = await Platform.settings();
    return supportEmail ? `\n\nIf you think this is a mistake, write to ${supportEmail}.` : '';
};

/** One line in the activity log, in words an admin can read. */
const log = (adminId: string, action: string, text: string, target?: { id: unknown; type: string }, institutionId?: unknown) =>
    AuditLog.create({ userId: adminId, action, targetId: target?.id, targetType: target?.type, institutionId, details: { text } });
const LOGGED = [
    'ADMIN_SUSPEND_USER', 'ADMIN_RESTORE_USER', 'ADMIN_SIGN_OUT_USER', 'ADMIN_MAKE_ADMIN', 'ADMIN_REMOVE_ADMIN', 'ADMIN_SUSPEND_INSTITUTION',
    'ADMIN_RESTORE_INSTITUTION', 'ADMIN_REMOVE_EXAM', 'ADMIN_RESTORE_EXAM', 'ADMIN_RESOLVE_REPORT', 'ADMIN_SETTINGS', 'ADMIN_ANNOUNCE',
    'APPROVE_INSTITUTION', 'REJECT_INSTITUTION'
];

const userOut = (u: any) => ({
    _id: u._id, displayName: u.displayName, username: u.username, email: u.email, avatar: u.avatar ?? '', globalRole: u.globalRole,
    emailVerified: u.emailVerified, deletionStatus: u.deletionStatus, suspended: !!u.suspendedAt, suspendReason: u.suspendedAt ? (u.suspendReason ?? '') : '',
    createdAt: u.createdAt, lastSeen: u.lastSeen ?? null
});
const USER = 'displayName username email avatar globalRole emailVerified deletionStatus suspendedAt suspendReason createdAt lastSeen';

export const AdminService = {
    /** The admin's home: what is waiting, and the platform in numbers. */
    async overview() {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const [students, teachers, institutions, seenToday, exams, suspended, pending, reports, errors, newest] = await Promise.all([
            User.countDocuments({ ...real, globalRole: 'Student' }),
            User.countDocuments({ ...real, globalRole: 'Teacher' }),
            Institution.countDocuments({ status: 'Active' }),
            User.countDocuments({ ...real, lastSeen: { $gte: today } }),
            Exam.countDocuments({ status: 'published', visibility: 'institution', blocked: { $ne: true } }),
            User.countDocuments({ suspendedAt: { $ne: null }, deletionStatus: { $ne: 'Deleted' } }),
            Institution.find({ status: 'Pending Approval' }).sort({ createdAt: 1 }).limit(20).select('name'),
            Report.countDocuments({ status: 'open' }),
            ErrorReport.countDocuments({ status: 'open' }),
            User.find(real).sort({ createdAt: -1 }).limit(4).select(USER).lean()
        ]);
        return {
            stats: { students, teachers, institutions, seenToday, exams, suspended },
            waiting: { institutions: pending.map((i: any) => ({ _id: i._id, name: i.name })), reports, errors },
            newest: newest.map(userOut)
        };
    },

    /* ---------- accounts ---------- */

    async users(query: { q?: unknown; role?: unknown; state?: unknown }) {
        const filter: any = { deletionStatus: { $ne: 'Deleted' } };
        if (ROLES.includes(String(query.role))) filter.globalRole = query.role === 'Student' ? { $in: ['Student', 'User'] } : String(query.role); // 'User' is a student from before roles
        if (query.state === 'suspended') filter.suspendedAt = { $ne: null };
        const q = words(query.q);
        if (q) filter.$or = ['displayName', 'username', 'email'].map((field) => ({ [field]: { $regex: q, $options: 'i' } }));
        const [total, users] = await Promise.all([User.countDocuments(filter), User.find(filter).sort({ createdAt: -1 }).limit(100).select(USER).lean()]);
        return { total, users: users.map(userOut) };
    },

    async user(id: unknown, adminId: string) {
        const u: any = await User.findOne({ _id: oid(id, 'Account'), deletionStatus: { $ne: 'Deleted' } }).select(USER).lean();
        if (!u) throw new ApiError(404, 'Account not found');
        const [members, owned, exams, attempts, reports, devices] = await Promise.all([
            InstitutionMember.find({ userId: u._id, status: 'Active' }).populate('institutionId', 'name'),
            // An institution's own account is its institution.
            u.globalRole === 'Institution Admin' ? Institution.findOne({ ownerId: u._id }).sort({ createdAt: -1 }).select('name status') : null,
            Exam.countDocuments({ ownerId: u._id }),
            ExamAttempt.countDocuments({ userId: u._id, submitted: true }),
            Report.countDocuments({ reportedUserId: u._id }),
            Session.countDocuments({ userId: u._id, expiresAt: { $gt: new Date() } })
        ]);
        const self = same(u._id, adminId);
        const admin = u.globalRole === 'Platform Admin';
        const usable = u.emailVerified && u.deletionStatus === 'Active' && !u.suspendedAt;
        return {
            ...userOut(u),
            institution: owned ? { _id: owned._id, name: owned.name, status: owned.status } : null,
            memberships: members.filter((m: any) => m.institutionId).map((m: any) => ({ _id: m.institutionId._id, name: m.institutionId.name, role: m.role })),
            counts: { exams, attempts, reports, devices },
            can: {
                suspend: !self && !admin && !u.suspendedAt,
                restore: !!u.suspendedAt,
                signOut: !self && devices > 0,
                makeAdmin: !admin && u.globalRole !== 'Institution Admin' && usable,
                removeAdmin: admin && !self
            }
        };
    },

    /** The account cannot sign in until it is restored. Every device is signed out at once. */
    async suspendUser(adminId: string, id: unknown, rawReason: unknown) {
        const reason = reasonOf(rawReason);
        if (same(id, adminId)) throw new ApiError(400, 'You cannot suspend yourself');
        const u: any = await User.findOne({ _id: oid(id, 'Account'), deletionStatus: { $ne: 'Deleted' } }).select('displayName email globalRole suspendedAt');
        if (!u) throw new ApiError(404, 'Account not found');
        if (u.globalRole === 'Platform Admin') throw new ApiError(403, 'Remove them from the admin team first');
        if (u.suspendedAt) throw new ApiError(400, 'This account is already suspended');
        await User.updateOne({ _id: u._id }, { suspendedAt: new Date(), suspendReason: reason, isOnline: false });
        await Session.deleteMany({ userId: u._id });
        kick(u._id);
        await log(adminId, 'ADMIN_SUSPEND_USER', `Suspended ${u.displayName}: ${reason}`, { id: u._id, type: 'User' });
        mail(u.email, 'Your Mindoviaa account is suspended', `Your account has been suspended.\n\nReason: ${reason}${await help()}`);
        return { suspended: true };
    },
    async restoreUser(adminId: string, id: unknown) {
        const u: any = await User.findOneAndUpdate({ _id: oid(id, 'Account'), suspendedAt: { $ne: null } }, { suspendedAt: null, $unset: { suspendReason: 1 } });
        if (!u) throw new ApiError(400, 'This account is not suspended');
        await log(adminId, 'ADMIN_RESTORE_USER', `Restored ${u.displayName}`, { id: u._id, type: 'User' });
        mail(u.email, 'Your Mindoviaa account is open again', 'Your account has been restored. You can sign in again.');
        return { suspended: false };
    },
    /** Signs the person out of every device. They can sign in again. */
    async signOutUser(adminId: string, id: unknown) {
        if (same(id, adminId)) throw new ApiError(400, 'Sign yourself out from your profile');
        const u: any = await User.findById(oid(id, 'Account')).select('displayName');
        if (!u) throw new ApiError(404, 'Account not found');
        const { deletedCount } = await Session.deleteMany({ userId: u._id });
        kick(u._id);
        await log(adminId, 'ADMIN_SIGN_OUT_USER', `Signed ${u.displayName} out of ${deletedCount} ${deletedCount === 1 ? 'device' : 'devices'}`, { id: u._id, type: 'User' });
        return { devices: deletedCount };
    },
    /** Adds a person to the admin team, or takes them off it. Nobody removes themselves, so the team is never empty. */
    async setAdmin(adminId: string, id: unknown, on: boolean) {
        const u: any = await User.findById(oid(id, 'Account')).select('displayName email globalRole emailVerified deletionStatus suspendedAt roleBeforeAdmin');
        if (!u) throw new ApiError(404, 'Account not found');
        if (on) {
            if (u.globalRole === 'Platform Admin') throw new ApiError(400, 'They are already on the admin team');
            if (u.globalRole === 'Institution Admin') throw new ApiError(400, 'An institution’s account cannot be a platform admin');
            if (!u.emailVerified || u.deletionStatus !== 'Active' || u.suspendedAt) throw new ApiError(400, 'Only an active, verified account can join the admin team');
            await User.updateOne({ _id: u._id }, { globalRole: 'Platform Admin', roleBeforeAdmin: u.globalRole });
            // They sign in again, so every device learns the new role.
            await Session.deleteMany({ userId: u._id });
            kick(u._id);
            await log(adminId, 'ADMIN_MAKE_ADMIN', `Added ${u.displayName} to the admin team`, { id: u._id, type: 'User' });
            mail(u.email, 'You are now a Mindoviaa admin', 'You were added to the Mindoviaa admin team. Sign in again to see the admin tools.');
            return { globalRole: 'Platform Admin' };
        }
        if (same(id, adminId)) throw new ApiError(400, 'Another admin has to remove you');
        if (u.globalRole !== 'Platform Admin') throw new ApiError(400, 'They are not on the admin team');
        const back = ['Student', 'Teacher', 'User'].includes(u.roleBeforeAdmin) ? u.roleBeforeAdmin : 'Student';
        await User.updateOne({ _id: u._id }, { globalRole: back, $unset: { roleBeforeAdmin: 1 } });
        await Session.deleteMany({ userId: u._id });
        kick(u._id);
        await log(adminId, 'ADMIN_REMOVE_ADMIN', `Removed ${u.displayName} from the admin team`, { id: u._id, type: 'User' });
        return { globalRole: back };
    },

    /* ---------- institutions ---------- */

    async institutions(query: { q?: unknown; status?: unknown; kind?: unknown }) {
        const filter: any = {};
        // A teacher who works alone has a space of this kind.
        if (query.kind === 'solo') filter.institutionType = SOLO;
        if (query.kind === 'institution') filter.institutionType = { $ne: SOLO };
        if (INSTITUTION_STATES.includes(String(query.status))) filter.status = String(query.status);
        const q = words(query.q);
        if (q) filter.$or = ['name', 'city'].map((field) => ({ [field]: { $regex: q, $options: 'i' } }));
        const [total, list] = await Promise.all([
            Institution.countDocuments(filter),
            Institution.find(filter).sort({ createdAt: -1 }).limit(100).select('name institutionType city status logo createdAt ownerId settings.visibility').lean()
        ]);
        const counts = await InstitutionMember.aggregate([
            { $match: { institutionId: { $in: list.map((i: any) => i._id) }, status: 'Active' } }, { $group: { _id: '$institutionId', n: { $sum: 1 } } }
        ]);
        return {
            total,
            institutions: list.map((i: any) => ({
                _id: i._id, name: i.name, institutionType: i.institutionType, city: i.city ?? '', status: i.status, logo: i.logo ?? '', createdAt: i.createdAt,
                private: i.settings?.visibility === 'Private',
                members: counts.find((n: any) => same(n._id, i._id))?.n ?? 0
            }))
        };
    },

    async institution(id: unknown) {
        const i: any = await Institution.findById(oid(id, 'Institution')).populate('ownerId', 'displayName email globalRole').lean();
        if (!i) throw new ApiError(404, 'Institution not found');
        const active = { institutionId: i._id, status: 'Active' };
        const [students, staff, classes, exams, reports] = await Promise.all([
            InstitutionMember.countDocuments({ ...active, role: 'Student' }),
            InstitutionMember.find({ ...active, role: { $ne: 'Student' } }).select('userId'),
            Class.countDocuments({ institutionId: i._id }),
            Exam.countDocuments({ institutionId: i._id, status: 'published', visibility: 'institution' }),
            Report.countDocuments({ kind: 'institution', targetId: i._id })
        ]);
        // The institution's own account is not one of its teachers.
        const teachers = staff.filter((m: any) => !(i.ownerId?.globalRole === 'Institution Admin' && same(m.userId, i.ownerId._id))).length;
        return {
            _id: i._id, name: i.name, institutionType: i.institutionType, city: i.city ?? '', description: i.description ?? '', website: i.website ?? '',
            email: i.email ?? '', phone: i.phone ?? '', logo: i.logo ?? '', status: i.status, reviewNote: i.reviewNote ?? '', createdAt: i.createdAt,
            owner: i.ownerId ? { _id: i.ownerId._id, displayName: i.ownerId.displayName, email: i.ownerId.email, account: i.ownerId.globalRole === 'Institution Admin' } : null,
            counts: { students, teachers, classes, exams, reports },
            can: { suspend: i.status === 'Active', restore: i.status === 'Suspended' }
        };
    },

    /** Nothing in it can be used until it is restored: classes, homework, library, exams and people. Nothing is removed, and students keep their own results. */
    async suspendInstitution(adminId: string, id: unknown, rawReason: unknown) {
        const reason = reasonOf(rawReason);
        const i: any = await Institution.findOneAndUpdate({ _id: oid(id, 'Institution'), status: 'Active' }, { status: 'Suspended', reviewNote: reason });
        if (!i) throw new ApiError(400, 'Only an open institution can be suspended');
        await log(adminId, 'ADMIN_SUSPEND_INSTITUTION', `Suspended ${i.name}: ${reason}`, { id: i._id, type: 'Institution' }, i._id);
        const owner = await User.findById(i.ownerId).select('email');
        mail(owner?.email, `${i.name} is suspended`, `${i.name} has been suspended on Mindoviaa.\n\nReason: ${reason}${await help()}`);
        await NotifyService.send([i.ownerId], { kind: 'platform', title: `${i.name} is suspended`, body: reason });
        return { status: 'Suspended' };
    },
    async restoreInstitution(adminId: string, id: unknown) {
        const i: any = await Institution.findOneAndUpdate({ _id: oid(id, 'Institution'), status: 'Suspended' }, { status: 'Active', $unset: { reviewNote: 1 } });
        if (!i) throw new ApiError(400, 'This institution is not suspended');
        await log(adminId, 'ADMIN_RESTORE_INSTITUTION', `Restored ${i.name}`, { id: i._id, type: 'Institution' }, i._id);
        const owner = await User.findById(i.ownerId).select('email');
        mail(owner?.email, `${i.name} is open again`, `${i.name} has been restored on Mindoviaa.`);
        await NotifyService.send([i.ownerId], { kind: 'platform', title: `${i.name} is open again` });
        return { status: 'Active' };
    },

    /* ---------- exams ---------- */

    /** Exams published to institutions. A person's own private exams are theirs alone and are not listed. */
    async exams(query: { q?: unknown; state?: unknown }) {
        const filter: any = { status: 'published', visibility: 'institution' };
        if (query.state === 'removed') filter.blocked = true;
        const q = words(query.q);
        if (q) filter.title = { $regex: q, $options: 'i' };
        const [total, list] = await Promise.all([
            Exam.countDocuments(filter),
            Exam.find(filter).sort({ updatedAt: -1 }).limit(100).populate('ownerId', 'displayName').populate('institutionId', 'name').lean()
        ]);
        const taken = await ExamAttempt.aggregate([
            { $match: { examId: { $in: list.map((e: any) => e._id) }, submitted: true } }, { $group: { _id: '$examId', n: { $sum: 1 } } }
        ]);
        return {
            total,
            exams: list.map((e: any) => ({
                _id: e._id, title: e.title, owner: e.ownerId?.displayName ?? 'Deleted account', institution: e.institutionId?.name ?? '',
                questions: e.totalQuestions, durationMinutes: e.durationMinutes, attempts: taken.find((t: any) => same(t._id, e._id))?.n ?? 0,
                updatedAt: e.updatedAt, removed: !!e.blocked, reason: e.blocked ? (e.blockedReason ?? '') : ''
            }))
        };
    },
    /** Takes an exam down (students stop seeing it and cannot take it) or puts it back. Its owner keeps it and is told. */
    async blockExam(adminId: string, id: unknown, on: boolean, rawReason?: unknown) {
        const reason = on ? reasonOf(rawReason) : '';
        const e: any = await Exam.findOne({ _id: oid(id, 'Exam'), status: 'published', visibility: 'institution' });
        if (!e) throw new ApiError(404, 'Exam not found');
        if (!!e.blocked === on) throw new ApiError(400, on ? 'This exam is already removed' : 'This exam is not removed');
        await Exam.updateOne({ _id: e._id }, on ? { blocked: true, blockedReason: reason } : { blocked: false, $unset: { blockedReason: 1 } });
        await log(adminId, on ? 'ADMIN_REMOVE_EXAM' : 'ADMIN_RESTORE_EXAM', on ? `Removed the exam “${e.title}”: ${reason}` : `Put back the exam “${e.title}”`, { id: e._id, type: 'Exam' }, e.institutionId);
        if (e.ownerId) {
            await NotifyService.send([e.ownerId], {
                kind: 'platform', title: on ? `Mindoviaa removed your exam “${e.title}”` : `Your exam “${e.title}” is back`, body: reason, screen: 'myExams'
            });
        }
        return { removed: on };
    },

    /* ---------- reports ---------- */

    async reports(query: { status?: unknown }) {
        const status = query.status === 'resolved' ? 'resolved' : 'open';
        const list: any[] = await Report.find({ status }).sort(status === 'open' ? { createdAt: 1 } : { resolvedAt: -1 }).limit(100)
            .populate('reporterId', 'displayName username').populate('reportedUserId', 'displayName username avatar suspendedAt globalRole').lean();
        const places = await Institution.find({ _id: { $in: list.filter((r) => r.kind === 'institution').map((r) => r.targetId) } }).select('name status logo');
        // How often the same person or institution has been reported, by anyone.
        const [byPerson, byPlace] = await Promise.all([
            Report.aggregate([{ $match: { reportedUserId: { $in: list.map((r) => r.reportedUserId?._id).filter(Boolean) } } }, { $group: { _id: '$reportedUserId', n: { $sum: 1 } } }]),
            Report.aggregate([{ $match: { kind: 'institution', targetId: { $in: places.map((p: any) => p._id) } } }, { $group: { _id: '$targetId', n: { $sum: 1 } } }])
        ]);
        return list.map((r) => {
            const place: any = r.kind === 'institution' ? places.find((p: any) => same(p._id, r.targetId)) : null;
            const who = r.reportedUserId;
            return {
                _id: r._id, kind: r.kind, reason: r.reason, description: r.description, snapshot: r.snapshot, status: r.status, resolution: r.resolution ?? null,
                createdAt: r.createdAt, resolvedAt: r.resolvedAt ?? null,
                reporter: r.reporterId ? { _id: r.reporterId._id, displayName: r.reporterId.displayName } : null,
                about: place
                    ? { _id: place._id, name: place.name, avatar: place.logo ?? '', institution: true, suspended: place.status === 'Suspended' }
                    : who
                        ? { _id: who._id, name: who.displayName, avatar: who.avatar ?? '', institution: false, suspended: !!who.suspendedAt }
                        : null,
                times: (place ? byPlace.find((n: any) => same(n._id, place._id))?.n : who ? byPerson.find((n: any) => same(n._id, who._id))?.n : 0) ?? 1
            };
        });
    },

    /**
     * Answers a report. dismiss: nothing was wrong. remove: the reported message is deleted for everyone.
     * suspend: the person, or the institution, is suspended (a reason is needed).
     * Other open reports about the same thing are answered with it, and everyone who reported is told.
     */
    async resolveReport(adminId: string, id: unknown, action: unknown, rawReason?: unknown) {
        const r: any = await Report.findOne({ _id: oid(id, 'Report'), status: 'open' });
        if (!r) throw new ApiError(404, 'This report is already answered');
        let resolution: 'dismissed' | 'removed' | 'suspended';
        const answered: any = { kind: r.kind, targetId: r.targetId };
        if (action === 'dismiss') resolution = 'dismissed';
        else if (action === 'remove') {
            if (r.kind !== 'message') throw new ApiError(400, 'Only a message can be removed');
            await ChatService.adminRemove(r.targetId);
            resolution = 'removed';
        } else if (action === 'suspend') {
            if (r.kind === 'institution') {
                const place = await Institution.findById(r.targetId).select('status');
                if (place?.status !== 'Suspended') await this.suspendInstitution(adminId, r.targetId, rawReason);
            } else {
                const person = await User.findById(r.reportedUserId).select('suspendedAt');
                if (!person) throw new ApiError(404, 'That account is gone');
                if (!person.suspendedAt) await this.suspendUser(adminId, r.reportedUserId, rawReason);
                // Everything else said about this person is answered too.
                delete answered.kind;
                delete answered.targetId;
                answered.reportedUserId = r.reportedUserId;
            }
            resolution = 'suspended';
        } else throw new ApiError(400, 'Choose what to do');

        const open = await Report.find({ ...answered, status: 'open' }).select('reporterId');
        await Report.updateMany({ _id: { $in: open.map((o: any) => o._id) } }, { status: 'resolved', resolution, resolvedBy: adminId, resolvedAt: new Date() });
        await log(adminId, 'ADMIN_RESOLVE_REPORT', `Answered ${open.length} ${open.length === 1 ? 'report' : 'reports'}: ${resolution}`, { id: r._id, type: 'Report' });
        await NotifyService.send(open.map((o: any) => o.reporterId), {
            kind: 'platform', title: 'We looked at your report',
            body: resolution === 'dismissed' ? 'We did not find anything against the rules. Thank you for telling us.' : 'We have acted on it. Thank you for telling us.'
        });
        return { resolved: open.length, resolution };
    },

    /* ---------- error reports ---------- */

    async errors(query: { status?: unknown }) {
        const status = query.status === 'fixed' ? 'fixed' : 'open';
        const list = await ErrorReport.find({ status }).sort({ lastAt: -1 }).limit(100).lean();
        return list.map((e: any) => ({
            _id: e._id, source: e.source, message: e.message, stack: e.stack, where: e.where, platform: e.platform, version: e.version,
            count: e.count, people: e.users?.length ?? 0, firstAt: e.firstAt, lastAt: e.lastAt, status: e.status
        }));
    },
    async setError(id: unknown, status: unknown) {
        if (status !== 'open' && status !== 'fixed') throw new ApiError(400, 'Choose open or fixed');
        const found = await ErrorReport.findByIdAndUpdate(oid(id, 'Error report'), { status });
        if (!found) throw new ApiError(404, 'Error report not found');
        return { status };
    },
    async removeError(id: unknown) {
        await ErrorReport.deleteOne({ _id: oid(id, 'Error report') });
    },

    /* ---------- the platform ---------- */

    async settings() {
        const [switches, team] = await Promise.all([
            Platform.settings(true), User.find({ globalRole: 'Platform Admin', deletionStatus: { $ne: 'Deleted' } }).sort({ createdAt: 1 }).select(USER).lean()
        ]);
        return { ...switches, team: team.map(userOut) };
    },
    async saveSettings(adminId: string, change: Record<string, unknown>) {
        const before = await Platform.settings(true);
        const after = await Platform.saveSettings(change);
        const said: string[] = [];
        if (before.maintenance !== after.maintenance) said.push(after.maintenance ? 'Closed the app for maintenance' : 'Opened the app again');
        if (before.minVersion !== after.minVersion) said.push(after.minVersion ? `Set the oldest allowed app version to ${after.minVersion}` : 'Allowed every app version');
        if (!said.length) said.push('Changed the platform settings');
        await log(adminId, 'ADMIN_SETTINGS', said.join('. '));
        return after;
    },

    /** One message to everyone, or to one kind of account. It arrives under the bell. */
    async announce(adminId: string, body: { title?: unknown; message?: unknown; audience?: unknown }) {
        const title = String(body.title ?? '').trim();
        const message = String(body.message ?? '').trim();
        if (title.length < 3 || title.length > 100) throw new ApiError(400, 'Give it a title of 3 to 100 characters');
        if (message.length > 300) throw new ApiError(400, 'Keep the message under 300 characters');
        const roles: Record<string, string | undefined> = { all: undefined, students: 'Student', teachers: 'Teacher', institutions: 'Institution Admin' };
        const audience = String(body.audience ?? 'all');
        if (!(audience in roles)) throw new ApiError(400, 'Choose who it is for');
        const ids = await User.find({ ...real, suspendedAt: null, _id: { $ne: adminId }, ...(roles[audience] ? { globalRole: roles[audience] } : {}) }).distinct('_id');
        const sent = await NotifyService.broadcast(ids, { kind: 'platform', title, body: message });
        await log(adminId, 'ADMIN_ANNOUNCE', `Announced to ${sent} ${sent === 1 ? 'person' : 'people'}: ${title}`);
        return { sent };
    },

    async activity() {
        const list = await AuditLog.find({ action: { $in: LOGGED } }).sort({ timestamp: -1 }).limit(100).populate('userId', 'displayName').populate('institutionId', 'name').lean();
        const old: Record<string, string> = { APPROVE_INSTITUTION: 'Approved', REJECT_INSTITUTION: 'Did not approve' };
        return list.map((a: any) => ({
            _id: a._id, who: a.userId?.displayName ?? 'Deleted account', at: a.timestamp,
            text: a.details?.text ?? `${old[a.action] ?? a.action} ${a.institutionId?.name ?? 'an institution'}${a.details?.note ? `: ${a.details.note}` : ''}`
        }));
    }
};
