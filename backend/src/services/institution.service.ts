import mongoose from 'mongoose';
import crypto from 'crypto';
import Institution from '../models/Institution';
import InstitutionMember from '../models/InstitutionMember';
import Class from '../models/Class';
import User from '../models/User';
import ApiError from '../utils/ApiError';

/** Join codes, of institutions and of classes: this many letters and numbers. */
export const CODE_LENGTH = 8;

/**
 * Run once when the server starts, to bring older data in line:
 * codes made before they had 8 characters are made again, and an institution account's own picture becomes
 * its institution's logo where the institution has none (the two are one picture, see `sharePicture`).
 */
export const upgradeInstitutions = async () => {
  const wrong = (code?: string | null) => (code ?? '').length !== CODE_LENGTH;
  for (const i of await Institution.find().select('studentJoinCode teacherJoinCode logo ownerId')) {
    const set: any = {};
    if (wrong(i.studentJoinCode)) set.studentJoinCode = await InstitutionService.generateUniqueJoinCode('S');
    if (wrong(i.teacherJoinCode)) set.teacherJoinCode = await InstitutionService.generateUniqueJoinCode('T');
    if (!i.logo) {
      const owner = await User.findOne({ _id: i.ownerId, globalRole: 'Institution Admin' }).select('avatar');
      if (owner?.avatar) set.logo = owner.avatar;
    }
    if (Object.keys(set).length) await Institution.updateOne({ _id: i._id }, { $set: set });
  }
  for (const k of await Class.find({ classCode: { $exists: true } }).select('classCode')) {
    if (wrong(k.classCode)) await Class.updateOne({ _id: k._id }, { $set: { classCode: await InstitutionService.generateUniqueJoinCode('S') } });
  }
};

/**
 * An institution account is the institution, not a person: its profile picture and the institution's logo are
 * one picture. Whichever of the two is changed, the other follows. `picture` is the new address, '' when removed.
 */
export const sharePicture = {
  /** The account changed its picture. */
  async fromAccount(userId: string, picture: string) {
    await Institution.updateMany({ ownerId: userId }, { $set: { logo: picture } });
  },
  /** The institution changed its logo. */
  async fromInstitution(ownerId: unknown, picture: string) {
    await User.updateOne({ _id: ownerId, globalRole: 'Institution Admin' }, { $set: { avatar: picture } });
  }
};

export class InstitutionService {
  static async generateUniqueJoinCode(_type: 'S' | 'T'): Promise<string> {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Exclude ambiguous I, O, 0, 1
    let isUnique = false;
    let code = '';
    while (!isUnique) {
      code = '';
      for (let i = 0; i < CODE_LENGTH; i++) {
        const randomIndex = crypto.randomInt(0, chars.length);
        code += chars[randomIndex];
      }
      // Every code mixes letters and numbers.
      if ((code.match(/[0-9]/g) ?? []).length < 2 || !/[A-Z]/.test(code)) continue;
      const existing = await Institution.findOne({ 
        $or: [ { studentJoinCode: code }, { teacherJoinCode: code } ]
      });
      // Class codes are typed into the same box, so no code may mean two things.
      if (!existing && !(await Class.exists({ classCode: code }))) {
        isUnique = true;
      }
    }
    return code;
  }

  /** Sends a new institution for approval, with its link name and joining rules worked out from the details given. */
  static async open(userId: string, d: Record<string, any>) {
    const { approveStudents, teachersCanInvite, ...details } = d;
    const base = String(details.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'institution';
    return InstitutionService.createInstitution(userId, {
      ...details,
      slug: `${base}-${crypto.randomBytes(3).toString('hex')}`,
      settings: { studentJoining: approveStudents === false ? 'Auto Approve' : 'Require Approval', teachersCanInvite: teachersCanInvite !== false }
    });
  }

  static async createInstitution(userId: string, data: any) {
    const session = await mongoose.startSession();
    session.startTransaction();
    
    try {
      const studentJoinCode = await InstitutionService.generateUniqueJoinCode('S');
      const teacherJoinCode = await InstitutionService.generateUniqueJoinCode('T');

      // Create the institution
      const institution = new Institution({
        ...data,
        ownerId: userId,
        status: 'Pending Approval', // a platform admin has to approve it
        studentJoinCode,
        teacherJoinCode,
        joinCodeStatus: 'Active',
        joinCodeCreatedAt: new Date()
      });
      
      await institution.save({ session });

      // Create the Owner membership
      const membership = new InstitutionMember({
        institutionId: institution._id,
        userId: userId,
        role: 'Owner',
        status: 'Active'
      });
      
      await membership.save({ session });

      await session.commitTransaction();
      session.endSession();
      
      return institution;
    } catch (error) {
      await session.abortTransaction();
      session.endSession();
      throw error;
    }
  }

  static async getInstitution(institutionId: string) {
    const institution = await Institution.findById(institutionId);
    if (!institution) {
      throw new ApiError(404, 'Institution not found');
    }
    return institution;
  }

  static async updateInstitution(institutionId: string, data: any) {
    const institution = await Institution.findByIdAndUpdate(
      institutionId,
      { $set: data },
      { new: true, runValidators: true }
    );
    if (!institution) {
      throw new ApiError(404, 'Institution not found');
    }
    return institution;
  }
}
