import mongoose from 'mongoose';
import Question from '../models/Question';
import QuestionResponse from '../models/QuestionResponse';
import Section from '../models/Section';
import User from '../../../models/User';
import { csv } from '../../../utils/download';
import { answerKeys, optionKeys, outcome, type State } from '../marking';
import { ExamEngine, examOver, passagesOf, paperQuestion } from './exam-engine.service';
import { standings, summaryOf } from './standings';
import ApiError from '../../../utils/ApiError';

type Id = mongoose.Types.ObjectId | string;

/** How an exam went, for those who run it: the ranking, the spread of the marks, and how each question did. */
export const Insight = {
  async load(examId: unknown, userId: Id) {
    const exam: any = await ExamEngine.staffExam(examId, userId);
    if (exam.visibility !== 'institution') throw new ApiError(400, 'This exam is not shared with an institution');
    const list = await standings(exam);
    const people = new Map((await User.find({ _id: { $in: list.map((s) => s.row.userId) } }).select('displayName username avatar').lean<any[]>()).map((u) => [String(u._id), u]));
    const ranking = list.map(({ rank, percentile, row }) => {
      const u = people.get(String(row.userId));
      return {
        rank, percentile, attemptId: row.attemptId, name: u?.displayName ?? 'Deleted account', username: u?.username ?? '', avatar: u?.avatar,
        score: row.totalScore, max: row.maxScore, right: row.correctCount, wrong: row.incorrectCount, partial: row.partialCount ?? 0,
        skipped: row.skippedCount, pending: row.pendingEvaluation, seconds: row.timeTakenSeconds
      };
    });
    return { exam, list, ranking };
  },

  async analysis(examId: unknown, userId: Id) {
    const { exam, list, ranking } = await Insight.load(examId, userId);
    const [sections, found] = await Promise.all([Section.find({ examId: exam._id }).sort({ order: 1, createdAt: 1 }), Question.find({ examId: exam._id }).sort({ order: 1, createdAt: 1 })]);
    const questions = sections.flatMap((s: any) => found.filter((q: any) => String(q.sectionId) === String(s._id)));
    const responses = await QuestionResponse.find({ attemptId: { $in: list.map((s) => s.row.attemptId) } }).lean<any[]>();
    const byQuestion = new Map<string, any[]>();
    for (const r of responses) byQuestion.set(String(r.questionId), [...(byQuestion.get(String(r.questionId)) ?? []), r]);
    // Ten steps of a tenth of the marks each. Below zero counts with the lowest, full marks with the highest.
    const spread = Array.from({ length: 10 }, () => 0);
    for (const { row } of list) spread[Math.max(0, Math.min(9, Math.floor((row.totalScore / (row.maxScore || 1)) * 10)))]++;
    return {
      _id: exam._id, title: exam.title, max: exam.totalMarks, over: await examOver(exam), summary: summaryOf(list), spread, ranking,
      pending: ranking.filter((r) => r.pending).length, passages: await passagesOf(questions),
      questions: questions.map((q: any) => {
        const answers = byQuestion.get(String(q._id)) ?? [];
        const count: Record<State, number> = { right: 0, wrong: 0, partial: 0, skipped: 0, pending: 0, marked: 0, cancelled: 0, unkeyed: 0 };
        const chosen: Record<string, number> = Object.fromEntries(optionKeys(q).map((k) => [k, 0]));
        let marks = 0;
        for (const r of answers) {
          const o = outcome({ ...q.toObject(), cancelled: false }, r);
          count[o.state]++;
          marks += o.marks ?? 0;
          for (const k of answerKeys(r.selectedOption)) if (k in chosen) chosen[k]++;
        }
        // A question nobody opened leaves no trace in the answers.
        count.skipped += list.length - answers.length;
        return {
          ...paperQuestion(q), section: (sections.find((s: any) => String(s._id) === String(q.sectionId)) as any)?.title ?? '',
          correct: answerKeys(q.correctAnswer), cancelled: !!q.cancelled, count, chosen, average: list.length ? Math.round((marks / list.length) * 100) / 100 : 0
        };
      })
    };
  },

  /** The ranking as a spreadsheet. */
  async file(examId: string, userId: Id) {
    const { exam, ranking } = await Insight.load(examId, userId);
    const rows = [
      ['Rank', 'Name', 'Username', 'Marks', 'Out of', 'Percent', 'Percentile', 'Right', 'Partly right', 'Wrong', 'Skipped', 'Not marked yet', 'Minutes taken'],
      ...ranking.map((r) => [r.rank, r.name, r.username, r.score, r.max, r.max ? Math.round((r.score / r.max) * 1000) / 10 : 0, r.percentile, r.right, r.partial, r.wrong, r.skipped, r.pending, Math.round(r.seconds / 6) / 10])
    ];
    return { name: `${exam.title} results`, body: csv(rows) };
  }
};
