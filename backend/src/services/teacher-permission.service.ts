import InstitutionMember from '../models/InstitutionMember';
import AuditLog from '../models/AuditLog';
import ApiError from '../utils/ApiError';

export class TeacherPermissionService {
  static async updatePermissions(institutionId: string, teacherId: string, permissions: Record<string, boolean>, adminId: string) {
    const membership = await InstitutionMember.findOne({ institutionId, userId: teacherId, role: 'Teacher' });
    if (!membership) throw new ApiError(404, 'Teacher not found in this institution');

    membership.permissions = { ...membership.permissions, ...permissions };
    await membership.save();

    await AuditLog.create({
      institutionId,
      userId: adminId,
      action: 'UPDATE_TEACHER_PERMISSIONS',
      targetId: teacherId,
      targetType: 'User',
      details: { permissions }
    });

    return membership;
  }
  
  static async checkPermission(institutionId: string, userId: string, permissionKey: string) {
    const membership = await InstitutionMember.findOne({ institutionId, userId });
    if (!membership) return false;
    
    if (membership.role === 'Owner' || membership.role === 'Institution Admin') return true;
    
    if (membership.role === 'Teacher') {
        return membership.permissions && membership.permissions[permissionKey] === true;
    }
    return false;
  }
}
