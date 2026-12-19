import mongoose from 'mongoose';
import crypto from 'crypto';
import Institution from '../models/Institution';
import InstitutionMember from '../models/InstitutionMember';
import ApiError from '../utils/ApiError';

export class InstitutionService {
  static async generateUniqueJoinCode(_type: 'S' | 'T'): Promise<string> {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Exclude ambiguous I, O, 0, 1
    let isUnique = false;
    let code = '';
    while (!isUnique) {
      code = '';
      for (let i = 0; i < 6; i++) {
        const randomIndex = crypto.randomInt(0, chars.length);
        code += chars[randomIndex];
      }
      const existing = await Institution.findOne({ 
        $or: [ { studentJoinCode: code }, { teacherJoinCode: code } ]
      });
      if (!existing) {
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
