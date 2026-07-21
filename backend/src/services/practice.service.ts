import Question from '../modules/exam/models/Question';
import ExamAttempt from '../modules/exam/models/ExamAttempt';
import QuestionResponse from '../modules/exam/models/QuestionResponse';
import Bookmark from '../models/Bookmark';

export class PracticeService {
  static async getPracticeDashboard(userId: string) {
    const subjects = await Question.distinct('subject', { status: { $in: ['published', 'approved'] } });
    return {
      subjects: subjects.filter(Boolean),
      weakAreas: ['Thermodynamics', 'Optics', 'Algebra'] // Basic mock for now until we have aggregation pipeline ready
    };
  }

  static async generatePracticeSession(userId: string, type: string, count: number = 10, filters: any = {}) {
    let query: any = { status: { $in: ['published', 'approved'] } };
    
    if (type === 'subject' && filters.subject) {
      query.subject = filters.subject;
    } else if (type === 'topic' && filters.topic) {
      query.topic = filters.topic;
    } else if (type === 'bookmarks') {
      const bookmarks = await Bookmark.find({ userId }).select('questionId');
      const questionIds = bookmarks.map(b => b.questionId);
      query._id = { $in: questionIds };
    }
    
    const questions = await Question.aggregate([
      { $match: query },
      { $sample: { size: count } }
    ]);

    const attempt = new ExamAttempt({
      userId,
      examId: null, // Practice sessions don't have a parent Exam ID
      sessionType: 'PRACTICE',
      resolvedQuestionOrder: questions.map(q => q._id)
    });
    await attempt.save();

    const responses = questions.map(q => ({
      attemptId: attempt._id,
      questionId: q._id,
      status: 'not_visited',
      timeSpentSeconds: 0
    }));
    await QuestionResponse.insertMany(responses);

    return {
      sessionId: attempt._id,
      questions
    };
  }
}

export default PracticeService;
