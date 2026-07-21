import { LearningActivityService } from './learning-activity.service';
import ExamAttempt from '../modules/exam/models/ExamAttempt';
import RevisionQueue from '../models/RevisionQueue';
import moment from 'moment';

export class RecommendationService {
  static async generateRecommendations(userId: string) {
    const recs: { id: string; type: string; title: string; message: string; action: string; priority: string }[] = [];
    
    // Rule 1: Check if daily goal is incomplete
    const progress = await LearningActivityService.getDailyProgress(userId);
    if (progress.percentage < 100) {
      recs.push({
        id: 'goal',
        type: 'goal',
        title: 'Daily Goal Incomplete',
        message: `You have ${progress.remainingMinutes} minutes left to reach today's goal. Keep going!`,
        action: '/(tabs)/learn/practice',
        priority: 'high'
      });
    }

    // Rule 2: Check revision queue
    const revisionCount = await RevisionQueue.countDocuments({ userId, status: 'needs_revision' });
    if (revisionCount > 10) {
      recs.push({
        id: 'revision',
        type: 'revision',
        title: 'Pending Revisions',
        message: `You have ${revisionCount} questions marked for revision. It's a good time to review them.`,
        action: '/(tabs)/learn/revision',
        priority: 'high'
      });
    }

    // Rule 3: Check low accuracy (dummy check for now, can be sophisticated later)
    const stats = await LearningActivityService.getDashboardStats(userId);
    if (stats.attemptsCount > 2 && stats.accuracy < 60) {
      recs.push({
        id: 'accuracy',
        type: 'practice',
        title: 'Improve Accuracy',
        message: `Your recent accuracy is ${stats.accuracy}%. Try some topic-wise practice to strengthen weak areas.`,
        action: '/(tabs)/learn/practice',
        priority: 'medium'
      });
    }

    // Add a default recommendation if none met
    if (recs.length === 0) {
      recs.push({
        id: 'default',
        type: 'practice',
        title: 'Ready for a Mock Test?',
        message: 'You have been studying well. Challenge yourself with a mock test.',
        action: '/(tabs)/learn/practice',
        priority: 'low'
      });
    }

    return recs.slice(0, 3); // Return top 3 recommendations
  }
}

export default RecommendationService;
