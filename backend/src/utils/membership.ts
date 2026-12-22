import mongoose from 'mongoose';
import Institution from '../models/Institution';
import InstitutionMember from '../models/InstitutionMember';
import ApiError from './ApiError';
import { onlyLooking, viewerIn } from './viewer';

export const ADMINS = ['Owner', 'Institution Admin'];
export const STAFF = [...ADMINS, 'Teacher'];

/* ---------- permissions ---------- */

/**
 * Everything a staff member can be allowed to do in an institution.
 * The owner and admins can do all of it. A teacher can do what the institution's Teacher role allows,
 * or what the role they were given allows. A student can do none of it.
 */
export const PERMISSIONS: { key: string; name: string; group: string }[] = [
  { key: 'requests', name: 'Answer join requests', group: 'People' },
  { key: 'members', name: 'Remove teachers and students', group: 'People' },
  { key: 'roles', name: 'Make roles and give them to teachers', group: 'People' },
  { key: 'invite', name: 'See the student join code', group: 'People' },
  { key: 'classes.create', name: 'Open classes', group: 'Classes' },
  { key: 'classes.all', name: 'Run every class, not only their own', group: 'Classes' },
  { key: 'attendance.manage', name: 'Choose how attendance is taken, and correct earlier days', group: 'Attendance' },
  { key: 'fees', name: 'Set fees, take payments and see who owes', group: 'Fees' },
  { key: 'fees.account', name: 'Change the UPI ID fees are paid to', group: 'Fees' },
  { key: 'exams.publish', name: 'Publish exams', group: 'Exams' },
  { key: 'notices.post', name: 'Post notices', group: 'Notices and calendar' },
  { key: 'notices.manage', name: 'Delete any notice', group: 'Notices and calendar' },
  { key: 'calendar.add', name: 'Add dates to the calendar', group: 'Notices and calendar' },
  { key: 'calendar.manage', name: 'Delete any date', group: 'Notices and calendar' },
  { key: 'settings', name: 'Change the institution page, codes and settings', group: 'Institution' }
];
export const ALL = PERMISSIONS.map((p) => p.key);
const TEACHER_DEFAULT = ['classes.create', 'exams.publish', 'notices.post', 'calendar.add'];

/** What a plain teacher may do here. */
export const teacherPermissions = (institution: any): string[] => {
  const set = institution.roles?.find((r: any) => r.builtIn === 'Teacher');
  if (set) return set.permissions.filter((p: string) => ALL.includes(p));
  // Before roles existed, the one choice was whether teachers saw the student code.
  return institution.settings?.teachersCanInvite === false ? TEACHER_DEFAULT : [...TEACHER_DEFAULT, 'invite'];
};

const roleOf = (institution: any, member: any) =>
  member?.role === 'Teacher' && member.roleId ? institution.roles?.find((r: any) => String(r._id) === String(member.roleId)) : undefined;

export const permissionsOf = (institution: any, member: any): string[] => {
  if (!member || member.status !== 'Active') return [];
  if (ADMINS.includes(member.role)) return ALL;
  if (member.role !== 'Teacher') return [];
  const role = roleOf(institution, member);
  return role ? role.permissions.filter((p: string) => ALL.includes(p)) : teacherPermissions(institution);
};

/** The name of a member's role as people see it. */
export const titleOf = (institution: any, member: any): string =>
  member.role === 'Institution Admin' ? 'Admin' : roleOf(institution, member)?.name ?? member.role;

/* ---------- who is calling ---------- */

/** Not yet approved is not closed: its owner prepares it. In all of these nothing of the institution can be used. */
export const SHUT = ['Suspended', 'Rejected', 'Closing', 'Closed', 'Archived'];
const shutFor = (status: string) => new ApiError(403, status === 'Suspended' ? 'Mindoviaa has suspended this institution.' : status === 'Rejected' ? 'Mindoviaa did not approve this institution.' : 'This institution has closed.');
/** Refuses anything inside an institution that is suspended or closed. */
export const mustBeOpen = async (institutionId: unknown) => {
  const found: any = await Institution.findById(institutionId).select('status');
  if (!found) throw new ApiError(404, 'Institution not found');
  if (SHUT.includes(found.status) && !onlyLooking()) throw shutFor(found.status);
};

/** A person's active membership. A platform admin who is reading gets one that sees everything (see `viewer.ts`). */
export const activeMember = async (institutionId: unknown, userId: unknown): Promise<any> => {
  const member = await InstitutionMember.findOne({ institutionId, userId, status: 'Active' });
  return member && ADMINS.includes(member.role) ? member : viewerIn(institutionId, userId) ?? member;
};

/** The caller's active membership in an institution that is not suspended or closed, or a 403. Pass roles to allow only some members. */
export const requireMember = async (institutionId: unknown, userId: string, roles?: string[]) => {
  const id = String(institutionId || '');
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, 'Choose an institution');
  const member = await activeMember(id, userId);
  if (!member) throw new ApiError(403, 'Only members can do this');
  if (roles && !roles.includes(member.role)) throw new ApiError(403, 'Your role here does not allow this');
  await mustBeOpen(member.institutionId);
  return member;
};

/**
 * The caller as a member, with the institution and everything they may do in it.
 * Pass a permission to refuse those without it, and open to refuse an institution that is not approved yet.
 */
export const memberWith = async (institutionId: unknown, userId: string, permission?: string, open = false) => {
  const member = await requireMember(institutionId, userId);
  const institution = await Institution.findById(member.institutionId);
  if (!institution) throw new ApiError(404, 'Institution not found');
  if (open && institution.status !== 'Active') throw new ApiError(403, 'This institution is not open yet');
  const permissions = permissionsOf(institution, member);
  if (permission && !permissions.includes(permission)) throw new ApiError(403, 'Your role here does not allow this');
  return { member, institution, permissions, viewer: !!member.viewer, can: (p: string) => permissions.includes(p) };
};

/** The institutions a person is in that can be used now. */
export const myInstitutionIds = async (userId: unknown) =>
  Institution.find({ _id: { $in: await InstitutionMember.find({ userId, status: 'Active' }).distinct('institutionId') }, status: { $nin: SHUT } }).distinct('_id');

/**
 * What a person may see of an institution, given what they may do in it.
 * Join codes, roles and settings go only to those who manage them.
 */
export const institutionFor = (inst: any, permissions: string[] = []) => {
  const o = inst.toObject ? inst.toObject() : { ...inst };
  if (permissions.includes('settings')) return o;
  const { _id, name, slug, logo, banner, description, institutionType, city, website, email, phone, address, director, status, createdAt } = o;
  const view: any = { _id, name, slug, logo, banner, description, institutionType, city, website, email, phone, address, director, status, createdAt };
  if (permissions.includes('invite') && o.joinCodeStatus === 'Active') view.studentJoinCode = o.studentJoinCode;
  return view;
};
