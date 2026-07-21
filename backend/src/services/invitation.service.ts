import Institution from '../models/Institution';
import AuditLog from '../models/AuditLog';
import ApiError from '../utils/ApiError';
import { InstitutionService } from './institution.service';

export class InvitationService {
  static async regenerateCode(institutionId: string, type: 'S' | 'T', userId: string) {
    const institution = await Institution.findById(institutionId);
    if (!institution) throw new ApiError(404, 'Institution not found');

    const newCode = await InstitutionService.generateUniqueJoinCode(type);
    
    if (type === 'S') {
      institution.studentJoinCode = newCode;
    } else {
      institution.teacherJoinCode = newCode;
    }
    
    institution.joinCodeLastRegeneratedAt = new Date();
    await institution.save();

    await AuditLog.create({
      institutionId,
      userId,
      action: `REGENERATE_${type === 'S' ? 'STUDENT' : 'TEACHER'}_CODE`
    });

    return newCode;
  }

  static async toggleCodeStatus(institutionId: string, status: 'Active' | 'Disabled', userId: string) {
    const institution = await Institution.findById(institutionId);
    if (!institution) throw new ApiError(404, 'Institution not found');

    institution.joinCodeStatus = status;
    await institution.save();

    await AuditLog.create({
      institutionId,
      userId,
      action: `SET_JOIN_CODE_STATUS`,
      details: { status }
    });

    return institution.joinCodeStatus;
  }
}
