import mongoose from 'mongoose';
import User from '../models/User';
import Class from '../models/Class';
import Subject from '../models/Subject';
import Resource from '../models/Resource';
import Announcement from '../models/Announcement';
import InstitutionActivity from '../models/InstitutionActivity';

import InstitutionMember from '../models/InstitutionMember';

export class TeacherDashboardService {
  static async getDashboardData(userId: string) {
    const user = await User.findById(userId);
    if (!user) throw new Error('User not found');

    const teacherId = user._id;
    const memberships = await InstitutionMember.find({ userId, role: 'Teacher', status: 'Active' });
    const institutionIds = memberships.map(m => m.institutionId);

    // Fetch teacher's classes
    const classes = await Class.find({ teacherId });
    const classIds = classes.map(c => c._id);
    
    // Total Students across all classes (unique)
    const studentIds = new Set();
    classes.forEach(c => {
      c.students.forEach(s => studentIds.add(s.toString()));
    });
    const totalStudents = studentIds.size;

    // Analytics (Classes, Subjects, Resources, Tests, Assignments)
    const [totalResources, totalTests, totalAssignments, draftResources, totalSubjects] = await Promise.all([
      Resource.countDocuments({ teacherId, status: { $ne: 'draft' } }),
      Resource.countDocuments({ teacherId, resourceType: 'Test', status: 'published' }),
      Resource.countDocuments({ teacherId, resourceType: 'Assignment', status: 'published' }),
      Resource.find({ teacherId, status: 'draft' }).sort({ updatedAt: -1 }).limit(3),
      Subject.countDocuments(institutionIds.length > 0 ? { institutionId: { $in: institutionIds } } : { _id: null }) 
    ]);

    // Today's Classes (In a real app, this relies on a timetable/schedule model. Here we'll return a mock schedule based on the teacher's classes)
    const todayClasses = classes.slice(0, 3).map((c, idx) => ({
      _id: c._id,
      name: c.name,
      time: ['09:00 AM - 10:00 AM', '11:00 AM - 12:30 PM', '02:00 PM - 03:00 PM'][idx] || 'TBD',
      studentCount: c.students.length,
      status: idx === 0 ? 'Completed' : idx === 1 ? 'Running' : 'Upcoming'
    }));

    // Pending Evaluations (Assignments and Tests)
    const pendingEvaluations = {
      assignments: await Resource.find({ teacherId, resourceType: 'Assignment' }).sort({ deadline: 1 }).limit(2),
      tests: await Resource.find({ teacherId, resourceType: 'Test' }).sort({ createdAt: -1 }).limit(2)
    };

    // Student Activity (Mocking from InstitutionActivity, ideally filtered by classIds)
    let studentActivity = [];
    if (institutionIds.length > 0) {
      studentActivity = await InstitutionActivity.find({ institutionId: { $in: institutionIds }, type: { $in: ['Student Joined', 'Assignment Submitted', 'Test Completed'] } })
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('userId', 'displayName avatar');
    }

    // Institution Updates
    let institutionUpdates = [];
    if (institutionIds.length > 0) {
      institutionUpdates = await InstitutionActivity.find({ institutionId: { $in: institutionIds }, type: { $nin: ['Student Joined', 'Assignment Submitted', 'Test Completed'] } })
        .sort({ createdAt: -1 })
        .limit(3);
    }

    // Teacher Announcements
    const announcements = await Announcement.find({ 
      $or: [
        { institutionId: { $in: institutionIds } },
        { authorId: teacherId }
      ]
    }).sort({ createdAt: -1 }).limit(3).populate('authorId', 'displayName');

    // Recent Resources
    const recentResources = await Resource.find({ teacherId, status: 'published' })
      .sort({ createdAt: -1 })
      .limit(3);

    // Class Performance (Mocked analytics)
    const classPerformance = {
      averageScore: 76,
      highestScore: 98,
      lowestScore: 32,
      passRate: 85,
      completionRate: 90
    };

    return {
      user: {
        displayName: user.displayName,
        institutionId: institutionIds.length > 0 ? institutionIds[0] : null,
      },
      todayClasses,
      pendingEvaluations,
      drafts: draftResources,
      studentActivity,
      institutionUpdates,
      announcements,
      recentResources,
      analytics: {
        classesManaged: classes.length,
        totalStudents,
        totalSubjects,
        totalResources,
        totalTests,
        totalAssignments
      },
      classPerformance
    };
  }
}
