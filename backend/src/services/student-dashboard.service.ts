import mongoose from 'mongoose';
import User from '../models/User';
import ExamResult from '../modules/exam/models/ExamResult';
import Resource from '../models/Resource';
import Announcement from '../models/Announcement';
import InstitutionActivity from '../models/InstitutionActivity';
import Bookmark from '../models/Bookmark';
import Exam from '../modules/exam/models/Exam';
import InstitutionMember from '../models/InstitutionMember';

export class StudentDashboardService {
  static async getDashboardData(userId: string) {
    const user = await User.findById(userId);
    if (!user) throw new Error('User not found');

    const memberships = await InstitutionMember.find({ userId, status: 'Active' });
    const institutionIds = memberships.map(m => m.institutionId);

    // 1. Fetch all ExamResults to calculate stats & weak areas
    const testAttempts = await ExamResult.find({ userId, published: true })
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

    const averageScore = testsCompleted > 0 ? Math.round(totalScore / testsCompleted) : '--';
    const accuracy = totalQuestionsAttempted > 0 ? Math.round((correctAnswers / totalQuestionsAttempted) * 100) : 0;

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
    if (institutionIds.length > 0) {
      pendingAssignmentsQuery.institutionId = { $in: institutionIds };
    }
    const pendingAssignments = await Resource.find(pendingAssignmentsQuery)
      .sort({ deadline: 1 })
      .limit(5)
      .populate('subjectId', 'name color')
      .populate('teacherId', 'displayName');

    // 4. Upcoming Tests (Resources + Platform Exams)
    const upcomingTestsQuery: any = { resourceType: 'Test', liveDate: { $gte: new Date() } };
    if (institutionIds.length > 0) {
      upcomingTestsQuery.institutionId = { $in: institutionIds };
    }
    const resourceTests = await Resource.find(upcomingTestsQuery)
      .sort({ liveDate: 1 })
      .limit(5)
      .populate('subjectId', 'name color')
      .populate('teacherId', 'displayName');
      
    // Platform Official Exams (Recently added or upcoming)
    const platformExams = await Exam.find({ status: 'published', createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } })
      .sort({ createdAt: -1 })
      .limit(3);

    const upcomingTests = [
      ...resourceTests.map(rt => ({ _id: rt._id, title: rt.title, subjectId: rt.subjectId, duration: rt.duration, type: 'Institution' })),
      ...platformExams.map(pe => ({ _id: pe._id, title: pe.title, subjectId: { name: pe.subject }, duration: pe.durationMinutes, type: 'Platform' }))
    ];

    // 5. Daily Goal Engine
    let goalTarget = 'Complete Daily Practice Target';
    let totalItems = 3; 
    let completedItems = 0;
    
    const todayAttempts = testAttempts.filter(a => new Date(a.createdAt).toDateString() === new Date().toDateString());
    
    if (pendingAssignments.length > 0) {
      const urgentAss = pendingAssignments[0];
      goalTarget = `Complete ${urgentAss.title}`;
      totalItems = 1;
      completedItems = 0; // Requires actual submission checking logic
    } else if (upcomingTests.length > 0) {
      goalTarget = `Attempt ${upcomingTests[0].title}`;
      totalItems = 1;
      completedItems = 0;
    } else if (weakAreas.length > 0) {
      goalTarget = `Practice ${weakAreas[0]} Concepts`;
      totalItems = 2;
      completedItems = Math.min(todayAttempts.length, 2);
    } else {
      completedItems = Math.min(todayAttempts.length, 3);
    }
    
    const dailyGoalProgress = Math.round((completedItems / totalItems) * 100);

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

    // 9. Recommendations based on Weak Areas
    let recommendations = weakAreas.map(wa => ({
      subject: wa,
      difficulty: 'Medium',
      questions: 25,
      estimatedTime: '30 Minutes'
    }));

    if (recommendations.length === 0 && user.targetExamination) {
      recommendations = [{
        subject: user.targetExamination + ' Basics',
        difficulty: 'Easy',
        questions: 20,
        estimatedTime: '25 Minutes'
      }];
    }

    // 10. Community Highlights
    const communityHighlights: any[] = [];
    
    // Quick Actions
    const quickActions = [
      { label: 'Continue Learning', icon: 'school', bgColor: '#fff3e0', iconColor: '#ef6c00', route: '/learning' },
      { label: 'Resume Test', icon: 'clock-check-outline', bgColor: '#e3f2fd', iconColor: '#1565c0', route: '/learning' },
      { label: 'Practice Questions', icon: 'brain', bgColor: '#e8f5e9', iconColor: '#2e7d32', route: '/learning' },
      { label: 'Bookmarks', icon: 'bookmark-multiple', bgColor: '#f3e5f5', iconColor: '#8e24aa', route: '/profile' },
      { label: 'Revision', icon: 'book-open-variant', bgColor: '#e0f7fa', iconColor: '#00838f', route: '/learning' }
    ];

    return {
      user: {
        displayName: user.displayName,
        streak: user.streak,
        targetExamination: user.targetExamination
      },
      dailyGoal: {
        target: goalTarget,
        progress: dailyGoalProgress
      },
      quickActions,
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
      },
      recommendations,
      communityHighlights
    };
  }
}
