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
      User.countDocuments({ role: 'Teacher' }),
      User.countDocuments({ role: 'Student' }),
      User.countDocuments({ role: 'Institution Admin' }),
      Class.countDocuments(),
      Subject.countDocuments(),
      Resource.countDocuments(),
      Resource.countDocuments({ resourceType: 'Test' }),
      Resource.countDocuments({ resourceType: 'Assignment' }),
      Group.countDocuments(),
      Message.countDocuments(),
      Institution.find({ isSetupComplete: false }).sort({ createdAt: -1 }).limit(5),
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

    const systemHealth = [
      { service: 'Authentication API', status: 'Healthy' },
      { service: 'MongoDB Cluster', status: 'Healthy' },
      { service: 'Socket.IO Server', status: 'Healthy' },
      { service: 'Cloudinary Storage', status: 'Warning', info: '85% Capacity' },
      { service: 'Email Dispatch', status: 'Healthy' }
    ];

    const securityAlerts = [
      { type: 'Multiple Failed Logins', ip: '192.168.1.104', timestamp: new Date() },
      { type: 'Suspicious API Rate', ip: '10.0.4.52', timestamp: new Date(Date.now() - 3600000) }
    ];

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
        activeUsersToday,
        storageUsed: '142 GB'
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
      examAnalytics: {
        testsConducted: 450,
        averageScores: 68
      },
      moderationQueue: reports,
      securityAlerts,
      systemHealth,
      recentActivity,
      recentAnnouncements
    };
  }
}
