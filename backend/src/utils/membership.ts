import mongoose from 'mongoose';
import Institution from '../models/Institution';
import InstitutionMember from '../models/InstitutionMember';
import ApiError from './ApiError';

export const ADMINS = ['Owner', 'Institution Admin'];
export const STAFF = [...ADMINS, 'Teacher'];

/** The caller's active membership, or a 403. Pass roles to allow only some members. */
export const requireMember = async (institutionId: unknown, userId: string, roles?: string[]) => {
  const id = String(institutionId || '');
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, 'Choose an institution');
  const member = await InstitutionMember.findOne({ institutionId: id, userId, status: 'Active' });
  if (!member) throw new ApiError(403, 'Only members can do this');
  if (roles && !roles.includes(member.role)) throw new ApiError(403, 'Your role here does not allow this');
  return member;
};

/** Same, and the institution must also be approved and open. */
export const requireOpenMember = async (institutionId: unknown, userId: string, roles?: string[]) => {
  const member = await requireMember(institutionId, userId, roles);
  if (!(await Institution.exists({ _id: member.institutionId, status: 'Active' }))) {
    throw new ApiError(403, 'This institution is not open yet');
  }
  return member;
};

export const myInstitutionIds = async (userId: string) =>
  (await InstitutionMember.find({ userId, status: 'Active' }).select('institutionId')).map((m: any) => m.institutionId);

/** What a person may see of an institution. Join codes go only to those allowed to hand them out. */
export const institutionFor = (inst: any, role?: string) => {
  const o = inst.toObject ? inst.toObject() : { ...inst };
  if (role && ADMINS.includes(role)) return o;
  const { _id, name, slug, logo, banner, description, institutionType, city, website, email, phone, address, status, createdAt } = o;
  const view: any = { _id, name, slug, logo, banner, description, institutionType, city, website, email, phone, address, status, createdAt };
  if (role === 'Teacher' && o.settings?.teachersCanInvite && o.joinCodeStatus === 'Active') view.studentJoinCode = o.studentJoinCode;
  return view;
};
