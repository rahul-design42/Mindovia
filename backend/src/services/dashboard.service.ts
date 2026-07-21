import User from '../models/User';
import Class from '../models/Class';
import Subject from '../models/Subject';
import Resource from '../models/Resource';
import Announcement from '../models/Announcement';
import InstitutionMember from '../models/InstitutionMember';

export class DashboardService {
  static async getInstitutionStats(institutionId: string) {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const activeMemberships = await InstitutionMember.find({ institutionId, status: 'Active' });
    const userIds = activeMemberships.map(m => m.userId);

    const [
      totalTeachers,
      totalStudents,
      totalClasses,
      totalSubjects,
      totalResources,
      totalTests,
      totalAssignments,
      announcementsPublished,
      pendingJoinRequests,
      activeUsersToday
    ] = await Promise.all([
      InstitutionMember.countDocuments({ institutionId, role: 'Teacher', status: 'Active' }),
      InstitutionMember.countDocuments({ institutionId, role: 'Student', status: 'Active' }),
      Class.countDocuments({ institutionId }),
      Subject.countDocuments({ institutionId }),
      Resource.countDocuments({ institutionId }),
      Resource.countDocuments({ institutionId, resourceType: 'Test' }),
      Resource.countDocuments({ institutionId, resourceType: 'Assignment' }),
      Announcement.countDocuments({ institutionId }),
      InstitutionMember.countDocuments({ institutionId, status: 'Pending' }),
      User.countDocuments({ 
        _id: { $in: userIds }, 
        lastSeen: { $gte: startOfToday } 
      })
    ]);

    return {
      totalTeachers,
      totalStudents,
      totalClasses,
      totalSubjects,
      totalResources,
      totalTests,
      totalAssignments,
      announcementsPublished,
      pendingJoinRequests,
      activeUsersToday
    };
  }
}
