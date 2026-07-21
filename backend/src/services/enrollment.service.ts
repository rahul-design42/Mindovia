import ClassMember from '../models/ClassMember';
import Class from '../models/Class';
import InstitutionMember from '../models/InstitutionMember';
import AuditLog from '../models/AuditLog';
import ApiError from '../utils/ApiError';

export class EnrollmentService {
  static async enrollStudent(institutionId: string, classId: string, studentId: string, enrollerId: string) {
    // Validate student belongs to institution
    const member = await InstitutionMember.findOne({ institutionId, userId: studentId, role: 'Student' });
    if (!member) throw new ApiError(400, 'Student is not a member of this institution');

    // Create enrollment
    const existing = await ClassMember.findOne({ classId, userId: studentId });
    if (existing) {
        if (existing.status !== 'Active') {
            existing.status = 'Active';
            await existing.save();
        }
    } else {
        await ClassMember.create({
            classId,
            userId: studentId,
            institutionId,
            role: 'Student',
            assignedBy: enrollerId
        });
        
        // Add to class students array for backwards compatibility
        await Class.findByIdAndUpdate(classId, { $addToSet: { students: studentId } });
    }

    await AuditLog.create({
      institutionId,
      userId: enrollerId,
      action: 'ENROLL_STUDENT',
      targetId: studentId,
      targetType: 'User',
      details: { classId }
    });
    
    return true;
  }

  static async unenrollStudent(institutionId: string, classId: string, studentId: string, unrollerId: string) {
    const enrollment = await ClassMember.findOne({ classId, userId: studentId, institutionId });
    if (!enrollment) throw new ApiError(404, 'Enrollment not found');

    enrollment.status = 'Dropped';
    await enrollment.save();

    await Class.findByIdAndUpdate(classId, { $pull: { students: studentId } });

    await AuditLog.create({
      institutionId,
      userId: unrollerId,
      action: 'UNENROLL_STUDENT',
      targetId: studentId,
      targetType: 'User',
      details: { classId }
    });

    return true;
  }
}
