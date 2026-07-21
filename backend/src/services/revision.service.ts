import RevisionQueue from '../models/RevisionQueue';
import Bookmark from '../models/Bookmark';
import Question from '../modules/exam/models/Question';

export class RevisionService {
  static async getRevisionDashboard(userId: string) {
    const wrongAnswersCount = await RevisionQueue.countDocuments({ userId, status: 'needs_revision' });
    const bookmarksCount = await Bookmark.countDocuments({ userId });
    
    return {
      wrongAnswersCount,
      bookmarksCount,
      revisionLists: []
    };
  }

  static async getRevisionQuestions(userId: string, type: 'wrong_answers' | 'bookmarks') {
    let questionIds: any[] = [];
    if (type === 'wrong_answers') {
      const queue = await RevisionQueue.find({ userId, status: 'needs_revision' });
      questionIds = queue.map(q => q.questionId);
    } else if (type === 'bookmarks') {
      const bookmarks = await Bookmark.find({ userId });
      questionIds = bookmarks.map(b => b.questionId);
    }
    
    const questions = await Question.find({ _id: { $in: questionIds } });
    return questions;
  }

  static async markRevised(userId: string, questionId: string) {
    await RevisionQueue.findOneAndUpdate(
      { userId, questionId },
      { status: 'revised', lastRevisedAt: new Date() }
    );
  }
}

export default RevisionService;
