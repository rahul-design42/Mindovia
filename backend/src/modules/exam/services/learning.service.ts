import mongoose from 'mongoose';
import Exam from '../models/Exam';
import Question from '../models/Question';
import ExamAttempt from '../models/ExamAttempt';
import QuestionResponse from '../models/QuestionResponse';
import ExamResult from '../models/ExamResult';
import QuestionRecord from '../models/QuestionRecord';
import ApiError from '../../../utils/ApiError';
import { answerKeys, isRight, optionKeys, readNumber } from '../marking';
import { Library, placeOf } from '../../library/library.service';
import { examOver, oid, optionsOf, paperQuestion, passagesOf, resultsOut, same, subjectOf, text } from './exam-engine.service';

/**
 * Personal learning: practice, revision and progress.
 *
 * Everything here is worked out from one record per person per question (QuestionRecord):
 *  - An exam attempt is counted into the records once, when its marks may be seen by the student.
 *  - A practice answer is counted as soon as it is checked.
 *  - A missed question goes into revision. Each right answer after that sends it further away
 *    (STEPS), and after the last step it is learned and leaves revision.
 * Written questions are not part of this: there is no right or wrong to count.
 */

type Id = mongoose.Types.ObjectId | string;
type State = 'right' | 'wrong' | 'skipped';

const DAY = 86_400_000;
/** Days until a question in revision comes back, after the 1st, 2nd, 3rd and 4th right answer in a row. */
const STEPS = [1, 3, 7, 16];
const MOST = 50;
const SIZES = [10, 20, 30, 50];
/** Under this share of right answers a topic is one to work on. */
const WEAK_BELOW = 75;

export const stateOf = (question: any, picked: string): State => (!picked ? 'skipped' : isRight(question, picked) ? 'right' : 'wrong');

/** The record after one more answer. */
export const after = (record: any, state: State, picked: string, at: Date) => {
  let streak = record?.streak ?? 0;
  let dueAt: Date | null = record?.dueAt ?? null;
  if (state !== 'right') {
    streak = 0;
    dueAt = at;
  } else if (dueAt) {
    streak += 1;
    // A few hours short of whole days, so that someone who studies each evening finds it due that evening.
    dueAt = streak <= STEPS.length ? new Date(at.getTime() + STEPS[streak - 1] * DAY - 4 * 3_600_000) : null;
    if (streak > STEPS.length) streak = 0;
  }
  return {
    right: (record?.right ?? 0) + (state === 'right' ? 1 : 0), wrong: (record?.wrong ?? 0) + (state === 'wrong' ? 1 : 0),
    streak, dueAt, lastState: state, lastPicked: picked, lastAt: at
  };
};

const shuffle = <T>(list: T[]) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

const card = (q: any, r: any) => ({
  _id: q._id, text: q.questionText, type: q.questionType, options: optionKeys(q).map((key) => ({ key })), subject: subjectOf(q), topic: q.topic ?? '', wrong: r.wrong ?? 0, state: r.lastState ?? null,
  picked: answerKeys(r.lastPicked), lastAt: r.lastAt ?? null, bookmarked: !!r.bookmarked
});

export class Learning {
  /** Counts this person's finished attempts that have not been counted yet. Every route here starts with it. */
  static async catchUp(userId: Id) {
    const attempts = await ExamAttempt.find({ userId, submitted: true, noted: { $ne: true }, examId: { $ne: null } }).sort({ endTime: 1 }).limit(MOST);
    for (const attempt of attempts as any[]) {
      const exam: any = await Exam.findById(attempt.examId).select('visibility publishSettings institutionId');
      if (exam?.visibility === 'institution') {
        // Not before the student may see the right answers: revision would give them away.
        const result: any = await ExamResult.findOne({ attemptId: attempt._id }).select('published');
        if ((!result?.published && !resultsOut(exam)) || !(await examOver(exam))) continue;
      }
      const claimed = await ExamAttempt.findOneAndUpdate({ _id: attempt._id, noted: { $ne: true } }, { noted: true });
      if (!claimed || !exam) continue;
      const [questions, responses] = await Promise.all([
        Question.find({ examId: exam._id, questionType: { $ne: 'DESCRIPTIVE' }, cancelled: { $ne: true } }),
        QuestionResponse.find({ attemptId: attempt._id })
      ]);
      const at: Date = attempt.endTime ?? new Date();
      await Learning.count(userId, (questions as any[]).map((q) => ({
        question: q, picked: (responses as any[]).find((r) => same(r.questionId, q._id))?.selectedOption ?? ''
      })), at);
    }
  }

  private static async count(userId: Id, answers: { question: any; picked: string }[], at: Date) {
    if (!answers.length) return;
    if (answers[0].question.lib) return Library.note(userId, answers, at);
    const records = await QuestionRecord.find({ userId, questionId: { $in: answers.map((a) => a.question._id) } });
    await QuestionRecord.bulkWrite(answers.map(({ question, picked }) => ({
      updateOne: {
        filter: { userId, questionId: question._id },
        update: { $set: after((records as any[]).find((r) => same(r.questionId, question._id)), stateOf(question, picked), picked, at) },
        upsert: true
      }
    })));
  }

  /**
   * The questions this person may practise, each with their record if there is one:
   * those in exams they published themselves, those they have already answered, and those in past papers they added.
   */
  private static async pool(userId: Id): Promise<{ q: any; r: any }[]> {
    await Learning.catchUp(userId);
    const [own, records] = await Promise.all([
      Exam.find({ ownerId: userId, status: 'published' }).select('_id'),
      QuestionRecord.find({ userId })
    ]);
    const questions = await Question.find({
      questionType: { $ne: 'DESCRIPTIVE' }, cancelled: { $ne: true },
      $or: [{ examId: { $in: own.map((e: any) => e._id) } }, { _id: { $in: (records as any[]).map((r) => r.questionId) } }]
    });
    const byQuestion = new Map<string, any>((records as any[]).map((r) => [String(r.questionId), r]));
    return [...(questions as any[]).map((q) => ({ q, r: byQuestion.get(String(q._id)) })), ...(await Library.pool(userId))];
  }

  /** What the practice screen chooses from: how many questions there are under each subject and topic. */
  static async practice(userId: Id) {
    const groups: Record<string, { subject: string; topic: string; total: number; missed: number }> = {};
    for (const { q, r } of await Learning.pool(userId)) {
      const subject = subjectOf(q);
      const topic = subject ? q.topic ?? '' : '';
      const g = (groups[`${subject}\n${topic}`] ??= { subject, topic, total: 0, missed: 0 });
      g.total++;
      if (r?.dueAt) g.missed++;
    }
    return { groups: Object.values(groups).sort((a, b) => a.subject.localeCompare(b.subject) || a.topic.localeCompare(b.topic)) };
  }

  /**
   * The questions for one sitting, without their answers.
   * from: 'practice' (subject, topics, count, missedOnly), 'due', 'mistakes', 'bookmarks', or one question by id.
   */
  static async session(userId: Id, body: any) {
    const pool = await Learning.pool(userId);
    const now = Date.now();
    let chosen: { q: any; r: any }[];
    if (body.questionId) {
      chosen = pool.filter(({ q }) => same(q._id, body.questionId));
    } else if (body.from === 'due' || body.from === 'mistakes') {
      chosen = pool.filter(({ r }) => r?.dueAt && (body.from === 'mistakes' || r.dueAt.getTime() <= now))
        .sort((a, b) => a.r.dueAt.getTime() - b.r.dueAt.getTime()).slice(0, MOST);
    } else if (body.from === 'bookmarks') {
      chosen = shuffle(pool.filter(({ r }) => r?.bookmarked)).slice(0, MOST);
    } else {
      const subject = text(body.subject, 60);
      const topics: string[] = (Array.isArray(body.topics) ? body.topics : []).map((t: unknown) => text(t, 60)).filter(Boolean);
      const count = SIZES.includes(Number(body.count)) ? Number(body.count) : SIZES[0];
      const fits = pool.filter(({ q, r }) =>
        (!subject || subjectOf(q) === subject) && (!topics.length || topics.includes(q.topic ?? '')) && (!body.missedOnly || r?.dueAt));
      // Ones never tried come first, then the ones not seen for longest.
      const fresh = shuffle(fits.filter(({ r }) => !r?.lastAt));
      const seen = fits.filter(({ r }) => r?.lastAt).sort((a, b) => a.r.lastAt.getTime() - b.r.lastAt.getTime());
      chosen = shuffle([...fresh, ...seen].slice(0, count));
    }
    if (!chosen.length) throw new ApiError(404, 'There are no questions here to practise.');
    return {
      passages: [...(await passagesOf(chosen.map(({ q }) => q).filter((q) => !q.lib))), ...(await Library.passages(chosen.map(({ q }) => q).filter((q) => q.lib)))],
      questions: chosen.map(({ q, r }) => ({ ...paperQuestion(q), subject: subjectOf(q), topic: q.topic ?? '', bookmarked: !!r?.bookmarked }))
    };
  }

  /** A question this person may practise or bookmark. */
  private static async mine(userId: Id, questionId: unknown) {
    if (placeOf(questionId)) return Library.question(userId, questionId);
    await Learning.catchUp(userId);
    const question: any = await Question.findOne({ _id: oid(questionId, 'Question'), questionType: { $ne: 'DESCRIPTIVE' }, cancelled: { $ne: true } });
    if (!question) throw new ApiError(404, 'Question not found');
    const allowed = (await QuestionRecord.exists({ userId, questionId: question._id }))
      || (await Exam.exists({ _id: question.examId, ownerId: userId, status: 'published' }));
    if (!allowed) throw new ApiError(404, 'Question not found');
    return question;
  }

  /** Checks one practice answer, counts it, and gives the solution. Nothing chosen counts as skipped. */
  static async answer(userId: Id, body: any) {
    const question = await Learning.mine(userId, body.questionId);
    const allowed = optionsOf(question).map((o) => o.key as string);
    const chosen = [...new Set<string>((Array.isArray(body.selected) ? body.selected : []).map(String))].filter((k) => allowed.includes(k)).sort();
    if (question.questionType === 'SINGLE_CORRECT' && chosen.length > 1) throw new ApiError(400, 'Choose one option');
    const number = question.questionType === 'NUMERIC' && text(body.text, 40) ? readNumber(body.text) : '';
    if (number === null) throw new ApiError(400, 'Write a number');
    const picked = question.questionType === 'NUMERIC' ? number : chosen.join(',');
    await Learning.count(userId, [{ question, picked }], new Date());
    return { state: stateOf(question, picked), correct: answerKeys(question.correctAnswer), also: (question.alsoAccepted ?? []).map(answerKeys), explanation: question.explanation ?? '' };
  }

  static async bookmark(userId: Id, questionId: unknown, body: any) {
    const question = await Learning.mine(userId, questionId);
    if (question.lib) await Library.bookmark(userId, question, !!body.on);
    else await QuestionRecord.updateOne({ userId, questionId: question._id }, { $set: { bookmarked: !!body.on } }, { upsert: true });
    return { bookmarked: !!body.on };
  }

  /** Revision lists: due now, everything still in revision, and bookmarks. */
  static async revision(userId: Id) {
    const pool = (await Learning.pool(userId)).filter(({ r }) => r);
    const now = Date.now();
    const inRevision = pool.filter(({ r }) => r.dueAt).sort((a, b) => a.r.dueAt.getTime() - b.r.dueAt.getTime());
    const list = (items: { q: any; r: any }[]) => ({ total: items.length, questions: items.slice(0, MOST).map(({ q, r }) => card(q, r)) });
    return {
      due: list(inRevision.filter(({ r }) => r.dueAt.getTime() <= now)),
      mistakes: list(inRevision),
      bookmarks: list(pool.filter(({ r }) => r.bookmarked).sort((a, b) => b.r.updatedAt.getTime() - a.r.updatedAt.getTime()))
    };
  }

  /** Accuracy, and the topics to work on, from the latest answer to each question. */
  static async progress(userId: Id) {
    const tried = (await Learning.pool(userId)).filter(({ r }) => r?.lastState);
    const since = Date.now() - 30 * DAY;
    const recent = tried.filter(({ r }) => r.lastAt.getTime() >= since && r.lastState !== 'skipped');
    const results = await ExamResult.find({ userId, examId: { $ne: null }, setAside: { $ne: true } }).select('examId');
    const past = await Library.counts(userId);

    const groups: Record<string, { subject: string; topic: string; right: number; total: number }> = {};
    for (const { q, r } of tried) {
      const subject = subjectOf(q);
      if (!subject) continue;
      const topic = q.topic ?? '';
      const g = (groups[`${subject}\n${topic}`] ??= { subject, topic, right: 0, total: 0 });
      g.total++;
      if (r.lastState === 'right') g.right++;
    }
    const topics = Object.values(groups).map((g) => ({ ...g, name: g.topic || g.subject, percent: Math.round((g.right / g.total) * 100) }));
    return {
      accuracy: recent.length ? Math.round((recent.filter(({ r }) => r.lastState === 'right').length / recent.length) * 100) : null,
      attempts: results.length + past.attempts, exams: new Set((results as any[]).map((r) => String(r.examId))).size + past.exams,
      tried: tried.length,
      weak: topics.filter((t) => t.percent < WEAK_BELOW).sort((a, b) => a.percent - b.percent || b.total - a.total).slice(0, 6),
      strong: topics.filter((t) => t.percent >= WEAK_BELOW).sort((a, b) => b.percent - a.percent || b.total - a.total).slice(0, 4)
    };
  }
}

export default Learning;
