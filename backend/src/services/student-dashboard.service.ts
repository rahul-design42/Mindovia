import mongoose from 'mongoose';
import User from '../models/User';
import ExamResult from '../modules/exam/models/ExamResult';
import Resource from '../models/Resource';
import Announcement from '../models/Announcement';
import InstitutionActivity from '../models/InstitutionActivity';
import Bookmark from '../models/Bookmark';
import Exam from '../modules/exam/models/Exam';
import { myInstitutionIds } from '../utils/membership';

export class StudentDashboardService {
  static async getDashboardData(userId: string) {
    const user = await User.findById(userId);
    if (!user) throw new Error('User not found');

    const institutionIds = await myInstitutionIds(userId);

    // 1. Fetch all ExamResults to calculate stats & weak areas
    const testAttempts = await ExamResult.find({ userId, published: true, setAside: { $ne: true } })
      .populate('examId', 'subject title createdAt');
    
    const testsCompleted = testAttempts.length;
    let totalScore = 0;
    let totalQuestionsAttempted = 0;
    let correctAnswers = 0;
    
    const subjectStats: Record<string, { attempts: number, correct: number, incorrect: number, score: number }> = {};

    testAttempts.forEach(attempt => {
      totalScore += attempt.totalScore;
      correctAnswers += attempt.correctCount;
      totalQuestionsAttempted += (attempt.correctCount + attempt.incorrectCount);

      const exam = attempt.examId as any;
      if (exam && exam.subject) {
        const subj = exam.subject;
        if (!subjectStats[subj]) {
          subjectStats[subj] = { attempts: 0, correct: 0, incorrect: 0, score: 0 };
        }
        subjectStats[subj].attempts += 1;
        subjectStats[subj].correct += attempt.correctCount;
        subjectStats[subj].incorrect += attempt.incorrectCount;
        subjectStats[subj].score += attempt.totalScore;
      }
    });

    const averageScore = testsCompleted > 0 ? Math.round(totalScore / testsCompleted) : null;
    const accuracy = totalQuestionsAttempted > 0 ? Math.round((correctAnswers / totalQuestionsAttempted) * 100) : null;

    // 2. Weak Areas Calculation
    const weakAreasList = Object.keys(subjectStats).map(subj => {
      const stats = subjectStats[subj];
      const totalAttempted = stats.correct + stats.incorrect;
      const acc = totalAttempted > 0 ? (stats.correct / totalAttempted) : 0;
      // Weakness Score Formula: (Low Accuracy) + (High Incorrect Count Penalty)
      const weaknessScore = (1 - acc) * 100 + (stats.incorrect * 2);
      return { subject: subj, weaknessScore, accuracy: acc * 100 };
    });
    
    // Sort descending by weakness score
    weakAreasList.sort((a, b) => b.weaknessScore - a.weaknessScore);
    const weakAreas = weakAreasList.slice(0, 3).map(wa => wa.subject);

    // 3. Pending Assignments
    const pendingAssignmentsQuery: any = { resourceType: 'Assignment', deadline: { $gte: new Date() } };
    pendingAssignmentsQuery.institutionId = { $in: institutionIds };
    const pendingAssignments = await Resource.find(pendingAssignmentsQuery)
      .sort({ deadline: 1 })
      .limit(5)
      .populate('subjectId', 'name color')
      .populate('teacherId', 'displayName');

    // 4. Upcoming Tests (Resources + Platform Exams)
    const upcomingTestsQuery: any = { resourceType: 'Test', liveDate: { $gte: new Date() } };
    upcomingTestsQuery.institutionId = { $in: institutionIds };
    const resourceTests = await Resource.find(upcomingTestsQuery)
      .sort({ liveDate: 1 })
      .limit(5)
      .populate('subjectId', 'name color')
      .populate('teacherId', 'displayName');
      
    // New exams of the student's own institutions. Other people's exams are nobody else's business.
    const platformExams = await Exam.find({ institutionId: { $in: institutionIds }, visibility: 'institution', blocked: { $ne: true }, status: 'published', createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } })
      .sort({ createdAt: -1 })
      .limit(3);

    const upcomingTests = [
      ...resourceTests.map(rt => ({ _id: rt._id, title: rt.title, subjectId: rt.subjectId, duration: rt.duration, type: 'Institution' })),
      ...platformExams.map(pe => ({ _id: pe._id, title: pe.title, subjectId: { name: pe.subject }, duration: pe.durationMinutes, type: 'Platform' }))
    ];

    // 6. Teacher Announcements
    let announcements = [];
    if (institutionIds.length > 0) {
      announcements = await Announcement.find({ institutionId: { $in: institutionIds } })
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('authorId', 'displayName');
    }

    // 7. Institution Updates
    let activities = [];
    if (institutionIds.length > 0) {
      activities = await InstitutionActivity.find({ institutionId: { $in: institutionIds } })
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('userId', 'displayName avatar');
    }

    // 8. Bookmarks
    const bookmarks = await Bookmark.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(3);

    return {
      user: {
        displayName: user.displayName,
        streak: user.streak,
        targetExamination: user.targetExamination
      },
      upcomingTests,
      pendingAssignments,
      announcements,
      activities,
      bookmarks,
      performance: {
        testsCompleted,
        averageScore,
        accuracy,
        weakAreas
      }
    };
  }
}
