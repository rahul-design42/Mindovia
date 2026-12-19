import mongoose from 'mongoose';
import User from '../models/User';
import Institution from '../models/Institution';
import Class from '../models/Class';
import Subject from '../models/Subject';
import Resource from '../models/Resource';

import Group from '../models/Group';
import Message from '../models/Message';
import Report from '../models/Report';
import Announcement from '../models/Announcement';
import InstitutionActivity from '../models/InstitutionActivity';

export class PlatformDashboardService {
  static async getDashboardData() {
    const realUser = { emailVerified: true, deletionStatus: 'Active' };
    const [
      totalInstitutions,
      totalTeachers,
      totalStudents,
      totalAdmins,
      totalClasses,
      totalSubjects,
      totalResources,
      totalTests,
      totalAssignments,
      totalCommunities,
      totalMessages,
      pendingInstitutions,
      reports,
      recentActivity,
      recentAnnouncements,
      institutions
    ] = await Promise.all([
      Institution.countDocuments(),
      User.countDocuments({ ...realUser, globalRole: 'Teacher' }),
      User.countDocuments({ ...realUser, globalRole: 'Student' }),
      User.countDocuments({ ...realUser, globalRole: 'Institution Admin' }),
      Class.countDocuments(),
      Subject.countDocuments(),
      Resource.countDocuments(),
      Resource.countDocuments({ resourceType: 'Test' }),
      Resource.countDocuments({ resourceType: 'Assignment' }),
      Group.countDocuments(),
      Message.countDocuments(),
      Institution.find({ status: 'Pending Approval' }).sort({ createdAt: -1 }).limit(5),
      Report.find().sort({ createdAt: -1 }).limit(5).populate('reporterId', 'displayName').populate('reportedUserId', 'displayName'),
      InstitutionActivity.find().sort({ createdAt: -1 }).limit(10).populate('institutionId', 'name'),
      Announcement.find().sort({ createdAt: -1 }).limit(5),
      Institution.find().sort({ createdAt: -1 }).limit(5)
    ]);

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const activeUsersToday = await User.countDocuments({ lastSeen: { $gte: startOfToday } });

    const videosUploaded = await Resource.countDocuments({ resourceType: 'Video' });
    const pdfsUploaded = await Resource.countDocuments({ resourceType: 'PDF' });

    return {
      stats: {
        totalInstitutions,
        totalTeachers,
        totalStudents,
        totalAdmins,
        totalClasses,
        totalSubjects,
        totalResources,
        totalTests,
        totalAssignments,
        totalCommunities,
        totalMessages,
        activeUsersToday
      },
      institutionOverview: institutions,
      pendingInstitutionRequests: pendingInstitutions,
      userAnalytics: {
        teachers: totalTeachers,
        students: totalStudents,
        admins: totalAdmins,
      },
      resourceAnalytics: {
        videos: videosUploaded,
        pdfs: pdfsUploaded,
        assignments: totalAssignments,
        tests: totalTests
      },
      moderationQueue: reports,
      recentActivity,
      recentAnnouncements
    };
  }
}
