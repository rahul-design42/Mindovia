import mongoose from 'mongoose';
import User from '../models/User';
import Class from '../models/Class';
import Subject from '../models/Subject';
import Resource from '../models/Resource';
import Announcement from '../models/Announcement';
import InstitutionActivity from '../models/InstitutionActivity';

import InstitutionMember from '../models/InstitutionMember';
import { myInstitutionIds } from '../utils/membership';

export class TeacherDashboardService {
  static async getDashboardData(userId: string) {
    const user = await User.findById(userId);
    if (!user) throw new Error('User not found');

    const teacherId = user._id;
    const memberships = await InstitutionMember.find({ userId, role: 'Teacher', status: 'Active' });
    const open = (await myInstitutionIds(userId)).map(String);
    const institutionIds = memberships.map(m => m.institutionId).filter((i) => open.includes(String(i)));

    // Fetch teacher's classes
    const classes = await Class.find({ teacherId, institutionId: { $in: open } });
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

    const classList = classes.map((c) => ({ _id: c._id, name: c.name, studentCount: c.students.length }));

    // Pending Evaluations (Assignments and Tests)
    const pendingEvaluations = {
      assignments: await Resource.find({ teacherId, resourceType: 'Assignment' }).sort({ deadline: 1 }).limit(2),
      tests: await Resource.find({ teacherId, resourceType: 'Test' }).sort({ createdAt: -1 }).limit(2)
    };

    // Student Activity 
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
        { authorId: teacherId, institutionId: { $in: open } }
      ]
    }).sort({ createdAt: -1 }).limit(3).populate('authorId', 'displayName');

    // Recent Resources
    const recentResources = await Resource.find({ teacherId, status: 'published' })
      .sort({ createdAt: -1 })
      .limit(3);

    return {
      user: {
        displayName: user.displayName,
        institutionId: institutionIds.length > 0 ? institutionIds[0] : null,
      },
      classes: classList,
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
      }
    };
  }
}
