import mongoose from 'mongoose';
import crypto from 'crypto';
import Institution from '../models/Institution';
import InstitutionMember from '../models/InstitutionMember';
import ApiError from '../utils/ApiError';

export class InstitutionService {
  static async generateUniqueJoinCode(type: 'S' | 'T'): Promise<string> {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Exclude ambiguous I, O, 0, 1
    let isUnique = false;
    let code = '';
    while (!isUnique) {
      code = 'PW-' + type + '-';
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
        status: 'Active',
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
