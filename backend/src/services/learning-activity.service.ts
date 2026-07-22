import LearningActivity from '../models/LearningActivity';
import DailyGoal from '../models/DailyGoal';
import ExamAttempt from '../modules/exam/models/ExamAttempt';
import mongoose from 'mongoose';
import moment from 'moment';

export class LearningActivityService {
  
  static async logActivity(userId: string, activityType: string, durationMinutes: number = 0, relatedEntityId?: string, relatedEntityType?: string, metadata?: any) {
    const activity = new LearningActivity({
      userId,
      activityType,
      duration: durationMinutes * 60, // store in seconds
      relatedEntityId,
      relatedEntityType,
      metadata
    });
    await activity.save();
    return activity;
  }

  static async getDailyProgress(userId: string) {
    const today = moment().startOf('day').toDate();
    
    // Get today's activities
    const activities = await LearningActivity.find({
      userId,
      createdAt: { $gte: today }
    });

    const completedSeconds = activities.reduce((total, act) => total + act.duration, 0);
    const completedMinutes = Math.floor(completedSeconds / 60);

    let goal = await DailyGoal.findOne({ userId });
    if (!goal) {
      goal = await DailyGoal.create({ userId, targetMinutes: 60 }); // default 1 hour
    }

    const remainingMinutes = Math.max(0, goal.targetMinutes - completedMinutes);
    const percentage = Math.min(100, Math.round((completedMinutes / goal.targetMinutes) * 100));

    return {
      targetMinutes: goal.targetMinutes,
      completedMinutes,
      remainingMinutes,
      percentage
    };
  }

  static async getStreak(userId: string) {
    // Basic streak calculation: group activities by day (using local timezone or UTC, assuming UTC for now)
    const activities = await LearningActivity.find({ userId })
      .select('createdAt')
      .sort({ createdAt: -1 });

    if (activities.length === 0) return { current: 0, longest: 0 };

    const daysSet = new Set<string>();
    activities.forEach(a => daysSet.add(moment(a.createdAt).format('YYYY-MM-DD')));
    
    const sortedDays = Array.from(daysSet).sort((a, b) => (a < b ? 1 : -1)); // descending
    
    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;
    
    const todayStr = moment().format('YYYY-MM-DD');
    const yesterdayStr = moment().subtract(1, 'days').format('YYYY-MM-DD');

    // Calculate current streak
    let checkDate = moment();
    if (!daysSet.has(todayStr) && !daysSet.has(yesterdayStr)) {
      currentStreak = 0;
    } else {
      let d = daysSet.has(todayStr) ? moment() : moment().subtract(1, 'days');
      while (daysSet.has(d.format('YYYY-MM-DD'))) {
        currentStreak++;
        d.subtract(1, 'days');
      }
    }

    // Calculate longest streak
    let prevDate: moment.Moment | null = null;
    for (let i = sortedDays.length - 1; i >= 0; i--) {
      const d = moment(sortedDays[i]);
      if (!prevDate) {
        tempStreak = 1;
      } else {
        if (d.diff(prevDate, 'days') === 1) {
          tempStreak++;
        } else {
          if (tempStreak > longestStreak) longestStreak = tempStreak;
          tempStreak = 1;
        }
      }
      prevDate = d;
    }
    if (tempStreak > longestStreak) longestStreak = tempStreak;

    return {
      current: currentStreak,
      longest: longestStreak
    };
  }

  static async getDashboardStats(userId: string) {
    const streak = await this.getStreak(userId);
    const dailyProgress = await this.getDailyProgress(userId);
    
    // Overall stats
    const allActivities = await LearningActivity.find({ userId });
    const totalStudySeconds = allActivities.reduce((acc, a) => acc + (a.duration || 0), 0);
    const studyHours = (totalStudySeconds / 3600).toFixed(1);

    const attempts = await ExamAttempt.find({ userId, submitted: true });
    let questionsSolved = 0;
    let correctCount = 0;
    
    attempts.forEach(a => {
      questionsSolved += ((a.correctCount || 0) + (a.incorrectCount || 0));
      correctCount += (a.correctCount || 0);
    });

    const accuracy = questionsSolved > 0 ? Math.round((correctCount / questionsSolved) * 100) : 0;

    return {
      streak,
      dailyProgress,
      questionsSolved,
      accuracy,
      studyHours,
      attemptsCount: attempts.length
    };
  }

  static async getProgressAnalytics(userId: string) {
    const attempts = await ExamAttempt.find({ userId, submitted: true });
    
    // Returning mocked rich analytics for the frontend to render charts
    // In production, this would run aggregations over LearningActivity and ExamAttempt
    return {
      totalAttempts: attempts.length,
      subjectAccuracy: [
        { subject: 'Physics', accuracy: 78 },
        { subject: 'Chemistry', accuracy: 65 },
        { subject: 'Mathematics', accuracy: 82 },
        { subject: 'History', accuracy: 55 }
      ],
      weeklyStudyTime: [
        { day: 'Mon', hours: 2 },
        { day: 'Tue', hours: 3 },
        { day: 'Wed', hours: 1.5 },
        { day: 'Thu', hours: 4 },
        { day: 'Fri', hours: 2.5 },
        { day: 'Sat', hours: 5 },
        { day: 'Sun', hours: 1 }
      ]
    };
  }
}

export default LearningActivityService;
