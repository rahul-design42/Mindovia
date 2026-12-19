import mongoose from 'mongoose';
import Exam from '../models/Exam';
import Section from '../models/Section';
import Question from '../models/Question';
import ExamAttempt from '../models/ExamAttempt';
import QuestionResponse from '../models/QuestionResponse';
import ExamResult from '../models/ExamResult';
import QuestionRecord from '../models/QuestionRecord';
import Institution from '../../../models/Institution';
import InstitutionMember from '../../../models/InstitutionMember';
import User from '../../../models/User';
import ApiError from '../../../utils/ApiError';
import { permissionsOf } from '../../../utils/membership';

/**
 * The exam engine: make, publish, take and mark exams.
 *
 * Rules that everything below relies on:
 *  - Only a draft can be changed. Publishing locks the questions, so an attempt always
 *    refers to the questions the student actually saw.
 *  - The server owns the clock. An attempt has a fixed end time and nothing is saved after it.
 *  - Right answers, explanations and model answers leave the server only in the editor
 *    (to the owner) and in solutions (after the attempt is submitted and results are visible).
 */

/** Option letters. A question has 2 to 8 options. */
export const KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;
const TYPES = ['SINGLE_CORRECT', 'MULTIPLE_CORRECT', 'DESCRIPTIVE'] as const;
const STAFF = ['Owner', 'Institution Admin'];
const TEACHING = ['Owner', 'Institution Admin', 'Teacher'];
const GRACE_MS = 5000; // an answer sent just before the end may arrive just after it

type Id = mongoose.Types.ObjectId | string;
export const same = (a: unknown, b: unknown) => String(a) === String(b);
const round2 = (n: number) => Math.round(n * 100) / 100;
export const oid = (value: unknown, what = 'Exam') => {
  if (!mongoose.isValidObjectId(value)) throw new ApiError(404, `${what} not found`);
  return String(value);
};
export const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);
export const answerKeys = (stored?: string) => (stored ? stored.split(',').filter(Boolean) : []);

/* ---------- who may do what ---------- */

const membership = (institutionId: Id, userId: Id) =>
  InstitutionMember.findOne({ institutionId, userId, status: 'Active' }).select('role roleId status');

/** The owner, or an admin of the institution the exam was published to. */
const isStaff = async (exam: any, userId: Id) => {
  if (same(exam.ownerId, userId)) return true;
  if (!exam.institutionId) return false;
  const m = await membership(exam.institutionId, userId);
  return !!m && STAFF.includes(m.role);
};

const ownedExam = async (examId: unknown, userId: Id) => {
  const exam = await Exam.findById(oid(examId));
  if (!exam || !same(exam.ownerId, userId)) throw new ApiError(404, 'Exam not found');
  return exam;
};

const draftExam = async (examId: unknown, userId: Id) => {
  const exam = await ownedExam(examId, userId);
  if (exam.status !== 'draft') throw new ApiError(400, 'A published exam cannot be changed. Make a copy to edit it.');
  return exam;
};

/** A published exam this person is allowed to see and take. */
const openExam = async (examId: unknown, userId: Id) => {
  const exam = await Exam.findById(oid(examId));
  if (!exam || exam.status !== 'published') throw new ApiError(404, 'Exam not found');
  // Taken down by Mindovia: it stays with its owner, who can read it but not take it.
  if (exam.blocked) throw new ApiError(same(exam.ownerId, userId) ? 403 : 404, same(exam.ownerId, userId) ? 'Mindovia removed this exam' : 'Exam not found');
  if (same(exam.ownerId, userId)) return exam;
  const m = exam.visibility === 'institution' && exam.institutionId ? await membership(exam.institutionId, userId) : null;
  // Until it opens, an exam exists only for the people who run it.
  if (m && (STAFF.includes(m.role) || windowOf(exam).state !== 'upcoming')) return exam;
  throw new ApiError(404, 'Exam not found');
};

/* ---------- shapes sent to the app ---------- */

const windowOf = (exam: any) => {
  const startAt: Date | undefined = exam.publishSettings?.startAt;
  const endAt: Date | undefined = exam.publishSettings?.endAt;
  const now = Date.now();
  const state = !startAt ? 'open' : now < startAt.getTime() ? 'upcoming' : endAt && now > endAt.getTime() ? 'closed' : 'open';
  return { startAt: startAt ?? null, endAt: endAt ?? null, state };
};

/** May students see their marks now? Either at once, or from the time the teacher set. Otherwise the teacher releases them. */
export const resultsOut = (exam: any) => {
  const how = exam.publishSettings?.resultVisibility;
  if (how === 'SCHEDULED') return !!exam.publishSettings?.resultsAt && exam.publishSettings.resultsAt.getTime() <= Date.now();
  return how !== 'MANUAL';
};

const futureTime = (value: unknown, what: string) => {
  const at = new Date(String(value));
  if (Number.isNaN(at.getTime())) throw new ApiError(400, `Choose a valid ${what}`);
  if (at.getTime() <= Date.now()) throw new ApiError(400, `The ${what} has already passed`);
  return at;
};

export const optionsOf = (q: any) => KEYS.filter((k) => q.options?.[k]).map((k) => ({ key: k, text: q.options[k] as string }));

/** The subject a question was given. Older questions carry a placeholder, which counts as none. */
export const subjectOf = (q: any) => (q.subject && q.subject !== 'Unclassified' ? String(q.subject) : '');

/** A question as the editor and the solutions see it. */
const fullQuestion = (q: any) => ({
  _id: q._id, sectionId: q.sectionId, type: q.questionType, text: q.questionText, options: optionsOf(q),
  correct: answerKeys(q.correctAnswer), marks: q.marks ?? 0, negativeMarks: q.negativeMarks ?? 0,
  explanation: q.explanation ?? '', modelAnswer: q.modelAnswer ?? '', subject: subjectOf(q), topic: q.topic ?? ''
});

/** A question as a student sees it during the exam: nothing that gives the answer away. */
export const paperQuestion = (q: any) => ({
  _id: q._id, sectionId: q.sectionId, type: q.questionType, text: q.questionText, options: optionsOf(q),
  marks: q.marks ?? 0, negativeMarks: q.negativeMarks ?? 0
});

/** Sections in order, each with its questions in order. */
const paperOf = async (examId: Id) => {
  const [sections, questions] = await Promise.all([
    Section.find({ examId }).sort({ order: 1, createdAt: 1 }),
    Question.find({ examId }).sort({ order: 1, createdAt: 1 })
  ]);
  const ordered = sections.flatMap((s: any) => questions.filter((q: any) => same(q.sectionId, s._id)));
  return { sections, questions: ordered };
};

const recount = async (examId: Id) => {
  const questions = await Question.find({ examId }).select('marks');
  await Exam.updateOne({ _id: examId }, {
    totalQuestions: questions.length,
    totalMarks: round2(questions.reduce((sum: number, q: any) => sum + (q.marks ?? 0), 0))
  });
};

/* ---------- making an exam ---------- */

const readQuestion = (body: any) => {
  const type = TYPES.includes(body.type) ? body.type : 'SINGLE_CORRECT';
  const questionText = text(body.text, 5000);
  if (!questionText) throw new ApiError(400, 'Write the question');
  const marks = Number(body.marks);
  if (!(marks > 0 && marks <= 100)) throw new ApiError(400, 'Marks must be between 0 and 100');
  const data: any = {
    questionType: type, questionText, marks: round2(marks), explanation: text(body.explanation, 5000),
    // What practice, revision and progress group questions by.
    subject: text(body.subject, 60) || 'Unclassified', topic: text(body.topic, 60)
  };

  if (type === 'DESCRIPTIVE') {
    return { ...data, options: undefined, correctAnswer: undefined, negativeMarks: 0, modelAnswer: text(body.modelAnswer, 10000), evaluationType: 'MANUAL' };
  }
  const given: string[] = (Array.isArray(body.options) ? body.options : []).map((o: unknown) => text(o, 1000));
  while (given.length && !given[given.length - 1]) given.pop();
  if (given.length < 2 || given.length > KEYS.length || given.some((o) => !o)) throw new ApiError(400, `Give 2 to ${KEYS.length} options, with none left empty`);
  const allowed = KEYS.slice(0, given.length) as readonly string[];
  const correct = [...new Set<string>((Array.isArray(body.correct) ? body.correct : []).map(String))].filter((k) => allowed.includes(k)).sort();
  if (type === 'SINGLE_CORRECT' && correct.length !== 1) throw new ApiError(400, 'Choose the right answer');
  if (type === 'MULTIPLE_CORRECT' && correct.length < 1) throw new ApiError(400, 'Choose the right answers');
  const negative = Number(body.negativeMarks || 0);
  if (!(negative >= 0 && negative <= marks)) throw new ApiError(400, 'The marks taken off cannot be more than the marks for the question');
  return {
    ...data, modelAnswer: undefined, evaluationType: 'AUTO', negativeMarks: round2(negative), correctAnswer: correct.join(','),
    options: Object.fromEntries(given.map((o, i) => [KEYS[i], o]))
  };
};

export class ExamEngine {
  static async create(userId: Id, body: any) {
    const exam = await Exam.create({
      title: text(body.title, 150) || 'Untitled exam', ownerId: userId, status: 'draft', visibility: 'private',
      examCategory: 'PERSONAL', durationMinutes: 60
    });
    await Section.create({ examId: exam._id, title: 'Section 1', order: 0 });
    return { _id: exam._id };
  }

  /** Everything the editor needs. Owner only. */
  static async forEditing(examId: unknown, userId: Id) {
    const exam = await ownedExam(examId, userId);
    const { sections, questions } = await paperOf(exam._id);
    const attempts = await ExamAttempt.countDocuments({ examId: exam._id });
    // Subjects and topics this person has used before, offered while tagging a question.
    const mine = (await Exam.find({ ownerId: userId }).select('_id')).map((e: any) => e._id);
    const used: { _id: { subject?: string; topic?: string } }[] = await Question.aggregate([
      { $match: { examId: { $in: mine } } }, { $group: { _id: { subject: '$subject', topic: '$topic' } } }
    ]);
    const tags: Record<string, string[]> = {};
    for (const u of used) {
      const subject = subjectOf(u._id);
      if (!subject) continue;
      tags[subject] ??= [];
      if (u._id.topic && !tags[subject].includes(u._id.topic)) tags[subject].push(u._id.topic);
    }
    return {
      tags: Object.keys(tags).sort().map((subject) => ({ subject, topics: tags[subject].sort() })),
      _id: exam._id, title: exam.title, durationMinutes: exam.durationMinutes, status: exam.status,
      totalQuestions: questions.length, totalMarks: round2(questions.reduce((s: number, q: any) => s + (q.marks ?? 0), 0)),
      attempts,
      sections: sections.map((s: any) => ({ _id: s._id, title: s.title })),
      questions: questions.map(fullQuestion)
    };
  }

  static async update(examId: unknown, userId: Id, body: any) {
    const exam = await draftExam(examId, userId);
    if (body.title !== undefined) {
      exam.title = text(body.title, 150);
      if (!exam.title) throw new ApiError(400, 'Give the exam a title');
    }
    if (body.durationMinutes !== undefined) {
      const minutes = Math.round(Number(body.durationMinutes));
      if (!(minutes >= 1 && minutes <= 600)) throw new ApiError(400, 'The time must be between 1 minute and 10 hours');
      exam.durationMinutes = minutes;
    }
    await exam.save();
    return { _id: exam._id };
  }

  static async addSection(examId: unknown, userId: Id, body: any) {
    const exam = await draftExam(examId, userId);
    const title = text(body.title, 120);
    if (!title) throw new ApiError(400, 'Give the section a name');
    const count = await Section.countDocuments({ examId: exam._id });
    if (count >= 20) throw new ApiError(400, 'An exam can have up to 20 sections');
    const section = await Section.create({ examId: exam._id, title, order: count });
    return { _id: section._id, title: section.title };
  }

  static async renameSection(examId: unknown, sectionId: unknown, userId: Id, body: any) {
    const exam = await draftExam(examId, userId);
    const title = text(body.title, 120);
    if (!title) throw new ApiError(400, 'Give the section a name');
    const section = await Section.findOneAndUpdate({ _id: oid(sectionId, 'Section'), examId: exam._id }, { title }, { new: true });
    if (!section) throw new ApiError(404, 'Section not found');
    return { _id: section._id, title: section.title };
  }

  static async removeSection(examId: unknown, sectionId: unknown, userId: Id) {
    const exam = await draftExam(examId, userId);
    if ((await Section.countDocuments({ examId: exam._id })) <= 1) throw new ApiError(400, 'An exam needs at least one section');
    const gone = await Section.findOneAndDelete({ _id: oid(sectionId, 'Section'), examId: exam._id });
    if (!gone) throw new ApiError(404, 'Section not found');
    await Question.deleteMany({ examId: exam._id, sectionId: gone._id });
    await recount(exam._id);
  }

  /** `ids` is every section of the exam, in the new order. */
  static async orderSections(examId: unknown, userId: Id, ids: unknown) {
    const exam = await draftExam(examId, userId);
    const sections = await Section.find({ examId: exam._id }).select('_id');
    const wanted = Array.isArray(ids) ? ids.map(String) : [];
    if (wanted.length !== sections.length || !sections.every((s: any) => wanted.includes(String(s._id)))) {
      throw new ApiError(400, 'Send every section once');
    }
    await Promise.all(wanted.map((id, order) => Section.updateOne({ _id: id, examId: exam._id }, { order })));
  }

  /** `ids` is every question of the section, in the new order. */
  static async orderQuestions(examId: unknown, sectionId: unknown, userId: Id, ids: unknown) {
    const exam = await draftExam(examId, userId);
    const questions = await Question.find({ examId: exam._id, sectionId: oid(sectionId, 'Section') }).select('_id');
    const wanted = Array.isArray(ids) ? ids.map(String) : [];
    if (wanted.length !== questions.length || !questions.every((q: any) => wanted.includes(String(q._id)))) {
      throw new ApiError(400, 'Send every question of the section once');
    }
    await Promise.all(wanted.map((id, order) => Question.updateOne({ _id: id, examId: exam._id }, { order })));
  }

  static async addQuestion(examId: unknown, userId: Id, body: any) {
    const exam = await draftExam(examId, userId);
    const section = await Section.findOne({ _id: oid(body.sectionId, 'Section'), examId: exam._id });
    if (!section) throw new ApiError(404, 'Section not found');
    const count = await Question.countDocuments({ examId: exam._id });
    if (count >= 300) throw new ApiError(400, 'An exam can have up to 300 questions');
    const last = await Question.findOne({ examId: exam._id, sectionId: section._id }).sort({ order: -1 }).select('order');
    const question = await Question.create({
      ...readQuestion(body), examId: exam._id, sectionId: section._id, order: (last?.order ?? -1) + 1, status: 'draft'
    });
    await recount(exam._id);
    return fullQuestion(question);
  }

  static async updateQuestion(examId: unknown, questionId: unknown, userId: Id, body: any) {
    const exam = await draftExam(examId, userId);
    const question = await Question.findOne({ _id: oid(questionId, 'Question'), examId: exam._id });
    if (!question) throw new ApiError(404, 'Question not found');
    question.set(readQuestion(body));
    await question.save();
    await recount(exam._id);
    return fullQuestion(question);
  }

  static async removeQuestion(examId: unknown, questionId: unknown, userId: Id) {
    const exam = await draftExam(examId, userId);
    const gone = await Question.findOneAndDelete({ _id: oid(questionId, 'Question'), examId: exam._id });
    if (!gone) throw new ApiError(404, 'Question not found');
    await QuestionRecord.deleteMany({ questionId: gone._id });
    await recount(exam._id);
  }

  /** Institutions this person may publish an exam to. */
  static async audiences(userId: Id) {
    const rows = await InstitutionMember.find({ userId, status: 'Active', role: { $in: TEACHING } }).populate('institutionId', 'name status roles settings');
    const open = rows.filter((m: any) => m.institutionId?.status === 'Active' && permissionsOf(m.institutionId, m).includes('exams.publish'));
    return Promise.all(open.map(async (m: any) => ({
      _id: m.institutionId._id, name: m.institutionId.name,
      students: await InstitutionMember.countDocuments({ institutionId: m.institutionId._id, status: 'Active', role: 'Student' })
    })));
  }

  static async publish(examId: unknown, userId: Id, body: any) {
    const exam = await draftExam(examId, userId);
    const { questions } = await paperOf(exam._id);
    if (!questions.length) throw new ApiError(400, 'Add at least one question first');

    // Set for either audience: nobody can start before this, and students do not see the exam until then.
    const startAt = body.startAt ? futureTime(body.startAt, 'start time') : undefined;

    if (body.audience === 'institution') {
      const m = await membership(oid(body.institutionId, 'Institution'), userId);
      const found = m ? await Institution.findOne({ _id: body.institutionId, status: 'Active' }).select('_id roles settings') : null;
      // Whoever the institution lets publish exams: its owner and admins, and teachers whose role allows it.
      const place = found && permissionsOf(found, m).includes('exams.publish') ? found : null;
      if (!place) throw new ApiError(403, 'You cannot publish to that institution');
      exam.visibility = 'institution';
      exam.examCategory = 'INSTITUTION';
      exam.institutionId = place._id;
      let endAt: Date | undefined;
      if (startAt) {
        const open = Math.round(Number(body.openMinutes || exam.durationMinutes));
        if (!(open >= exam.durationMinutes && open <= 30 * 24 * 60)) throw new ApiError(400, 'It must stay open at least as long as the exam takes');
        endAt = new Date(startAt.getTime() + open * 60_000);
      }
      // Marks go to students at once, when the teacher releases them, or at a time set now.
      const results = body.results === 'at' ? 'SCHEDULED' : body.results === 'manual' || body.showResults === false ? 'MANUAL' : 'IMMEDIATE';
      const resultsAt = results === 'SCHEDULED' ? futureTime(body.resultsAt, 'time for the results') : undefined;
      if (resultsAt && startAt && resultsAt.getTime() < startAt.getTime()) throw new ApiError(400, 'Results cannot come out before the exam starts');
      // Fairness: the attempt ends when the student has left the exam screen this many times.
      const leaveLimit = Math.round(Number(body.leaveLimit || 0));
      if (!(leaveLimit >= 0 && leaveLimit <= 20)) throw new ApiError(400, 'Choose how many times a student may leave the exam screen');
      exam.publishSettings = { startAt, endAt, durationMinutes: exam.durationMinutes, resultVisibility: results, resultsAt, leaveLimit } as any;
    } else {
      exam.visibility = 'private';
      exam.examCategory = 'PERSONAL';
      exam.institutionId = undefined;
      exam.publishSettings = { startAt, resultVisibility: 'IMMEDIATE' } as any;
    }
    exam.status = 'published';
    exam.totalQuestions = questions.length;
    exam.totalMarks = round2(questions.reduce((s: number, q: any) => s + (q.marks ?? 0), 0));
    await exam.save();
    if (exam.institutionId) {
      const { NotifyService } = await import('../../../services/notify.service');
      await NotifyService.send(await NotifyService.membersOf(exam.institutionId, { role: 'Student' }), {
        kind: 'exam', title: `New exam: ${exam.title}`, body: startAt ? `Opens ${startAt.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : 'You can take it now',
        screen: 'instructions', params: { id: String(exam._id) }
      });
    }
    return { _id: exam._id, status: exam.status };
  }

  /** Back to a draft, while nobody has started it. */
  static async unpublish(examId: unknown, userId: Id) {
    const exam = await ownedExam(examId, userId);
    if (exam.status !== 'published') throw new ApiError(400, 'This exam is not published');
    if (await ExamAttempt.exists({ examId: exam._id })) throw new ApiError(400, 'It has been attempted, so it cannot be changed. Make a copy to edit it.');
    exam.status = 'draft';
    await exam.save();
    return { _id: exam._id, status: exam.status };
  }

  /** A private draft with the same sections and questions. */
  static async copy(examId: unknown, userId: Id) {
    const from = await ownedExam(examId, userId);
    const { sections, questions } = await paperOf(from._id);
    const exam = await Exam.create({
      title: `${from.title} (copy)`.slice(0, 150), ownerId: userId, status: 'draft', visibility: 'private',
      examCategory: 'PERSONAL', durationMinutes: from.durationMinutes
    });
    for (const [order, s] of sections.entries()) {
      const section = await Section.create({ examId: exam._id, title: (s as any).title, order });
      const mine = questions.filter((q: any) => same(q.sectionId, (s as any)._id));
      if (mine.length) {
        await Question.insertMany(mine.map((q: any, i: number) => ({
          examId: exam._id, sectionId: section._id, order: i, status: 'draft', questionType: q.questionType, questionText: q.questionText,
          options: q.options, correctAnswer: q.correctAnswer, marks: q.marks, negativeMarks: q.negativeMarks,
          explanation: q.explanation, modelAnswer: q.modelAnswer, evaluationType: q.evaluationType, subject: q.subject, topic: q.topic
        })));
      }
    }
    await recount(exam._id);
    return { _id: exam._id };
  }

  static async remove(examId: unknown, userId: Id) {
    const exam = await ownedExam(examId, userId);
    if (exam.visibility === 'institution' && (await ExamAttempt.exists({ examId: exam._id, userId: { $ne: userId } }))) {
      throw new ApiError(400, 'Students have taken this exam, so it cannot be deleted.');
    }
    const attempts = await ExamAttempt.find({ examId: exam._id }).select('_id');
    const ids = attempts.map((a: any) => a._id);
    const questionIds = (await Question.find({ examId: exam._id }).select('_id')).map((q: any) => q._id);
    await Promise.all([
      QuestionRecord.deleteMany({ questionId: { $in: questionIds } }),
      QuestionResponse.deleteMany({ attemptId: { $in: ids } }), ExamResult.deleteMany({ examId: exam._id }),
      ExamAttempt.deleteMany({ examId: exam._id }), Question.deleteMany({ examId: exam._id }),
      Section.deleteMany({ examId: exam._id }), Exam.deleteOne({ _id: exam._id })
    ]);
  }

  /* ---------- lists ---------- */

  static async mine(userId: Id) {
    const exams = await Exam.find({ ownerId: userId }).sort({ updatedAt: -1 });
    const ids = exams.map((e: any) => e._id);
    const [done, running] = await Promise.all([
      // This person's own results per exam: how many, the best and the most recent.
      ExamResult.aggregate([
        { $match: { userId: new mongoose.Types.ObjectId(String(userId)), examId: { $in: ids } } }, { $sort: { createdAt: 1 } },
        { $group: { _id: '$examId', n: { $sum: 1 }, best: { $max: '$totalScore' }, latest: { $last: '$totalScore' } } }
      ]),
      ExamAttempt.find({ userId, examId: { $in: ids }, submitted: false, scheduledEndTime: { $gt: new Date() } }).select('examId')
    ]);
    return exams.map((e: any) => {
      const mine = done.find((d: any) => same(d._id, e._id));
      return {
        _id: e._id, title: e.title, status: e.status, questions: e.totalQuestions, marks: e.totalMarks, durationMinutes: e.durationMinutes,
        shared: e.visibility === 'institution', removed: !!e.blocked, ...(e.status === 'published' ? windowOf(e) : {}),
        attempts: mine?.n ?? 0, best: mine?.best ?? null, latest: mine?.latest ?? null,
        inProgress: running.find((r: any) => same(r.examId, e._id))?._id ?? null
      };
    });
  }

  /** Exams published to an institution, for its members. */
  static async forSpace(institutionId: unknown, userId: Id) {
    const m = await membership(oid(institutionId, 'Institution'), userId);
    if (!m) throw new ApiError(403, 'You are not a member of this institution');
    const exams = await Exam.find({ institutionId, status: 'published', visibility: 'institution', blocked: { $ne: true } }).sort({ createdAt: -1 });
    const ids = exams.map((e: any) => e._id);
    const mine = await ExamAttempt.find({ userId, examId: { $in: ids } }).select('examId submitted scheduledEndTime');
    const runs = (e: any) => same(e.ownerId, userId) || STAFF.includes(m.role);
    // Students get an exam in their list only once it has opened.
    return exams.filter((e: any) => runs(e) || windowOf(e).state !== 'upcoming').map((e: any) => {
      const a: any = mine.find((x: any) => same(x.examId, e._id));
      return {
        _id: e._id, title: e.title, questions: e.totalQuestions, marks: e.totalMarks, durationMinutes: e.durationMinutes,
        ...windowOf(e), staff: runs(e),
        mine: !a ? 'none' : a.submitted || a.scheduledEndTime <= new Date() ? 'done' : 'running', attemptId: a?._id ?? null
      };
    });
  }

  /* ---------- taking an exam ---------- */

  /** The "before you start" screen. */
  static async summary(examId: unknown, userId: Id) {
    const exam = await openExam(examId, userId);
    const questions = await Question.find({ examId: exam._id }).select('marks negativeMarks questionType');
    const attempts = await ExamAttempt.find({ examId: exam._id, userId }).sort({ startTime: -1 });
    const running: any = attempts.find((a: any) => !a.submitted && a.scheduledEndTime > new Date());
    const personal = exam.visibility !== 'institution';
    const w = windowOf(exam);
    const blocked = running ? '' : w.state === 'upcoming' ? 'This exam has not opened yet.'
      : w.state === 'closed' ? 'This exam has closed.'
      : !personal && attempts.length ? 'You have already taken this exam.' : '';
    const objective = questions.filter((q: any) => q.questionType !== 'DESCRIPTIVE');
    const uniform = (pick: (q: any) => number) => (objective.length && objective.every((q: any) => pick(q) === pick(objective[0])) ? pick(objective[0]) : null);
    return {
      _id: exam._id, title: exam.title, questions: questions.length, marks: exam.totalMarks, durationMinutes: exam.durationMinutes,
      personal, owner: same(exam.ownerId, userId), staff: await isStaff(exam, userId), ...w,
      // Filled only when every objective question is marked the same way.
      marksEach: uniform((q) => q.marks ?? 0), negativeEach: uniform((q) => q.negativeMarks ?? 0),
      written: questions.length - objective.length,
      // Everyone's clock runs from the start time when the exam is open for exactly as long as it takes.
      fixedClock: !!w.startAt && !!w.endAt && w.endAt.getTime() - w.startAt.getTime() === exam.durationMinutes * 60_000,
      leaveLimit: (!personal && exam.publishSettings?.leaveLimit) || 0,
      resultsLater: !resultsOut(exam), resultsAt: exam.publishSettings?.resultVisibility === 'SCHEDULED' ? exam.publishSettings.resultsAt ?? null : null,
      attemptId: running?._id ?? null, done: attempts.filter((a: any) => a.submitted).length, blocked
    };
  }

  /** Starts an attempt, or returns the one already running. */
  static async start(examId: unknown, userId: Id) {
    const exam = await openExam(examId, userId);
    const personal = exam.visibility !== 'institution';
    for (const a of await ExamAttempt.find({ examId: exam._id, userId, submitted: false })) {
      if ((a as any).scheduledEndTime > new Date()) return { attemptId: a._id };
      await ExamEngine.finish(a);
    }
    const w = windowOf(exam);
    if (w.state === 'upcoming') throw new ApiError(400, 'This exam has not opened yet.');
    if (w.state === 'closed') throw new ApiError(400, 'This exam has closed.');
    if (!personal && (await ExamAttempt.exists({ examId: exam._id, userId }))) throw new ApiError(400, 'You have already taken this exam.');
    let endsAt = new Date(Date.now() + exam.durationMinutes * 60_000);
    if (w.endAt && w.endAt < endsAt) endsAt = w.endAt;
    const attempt = await ExamAttempt.create({
      userId, examId: exam._id, sessionType: personal ? 'PERSONAL_LEARNING' : 'INSTITUTION', startTime: new Date(), scheduledEndTime: endsAt
    });
    return { attemptId: attempt._id };
  }

  private static async myAttempt(attemptId: unknown, userId: Id) {
    const attempt = await ExamAttempt.findById(oid(attemptId, 'Attempt'));
    if (!attempt || !same(attempt.userId, userId)) throw new ApiError(404, 'Attempt not found');
    return attempt;
  }

  /** A running attempt. If its time is over, it is submitted here and the caller is told. */
  private static async running(attemptId: unknown, userId: Id) {
    const attempt: any = await ExamEngine.myAttempt(attemptId, userId);
    if (!attempt.submitted && attempt.scheduledEndTime.getTime() + GRACE_MS < Date.now()) await ExamEngine.finish(attempt);
    if (attempt.submitted) throw new ApiError(409, 'This exam has been submitted.');
    return attempt;
  }

  /** The paper and the answers so far. */
  static async paper(attemptId: unknown, userId: Id) {
    const attempt: any = await ExamEngine.myAttempt(attemptId, userId);
    if (!attempt.submitted && attempt.scheduledEndTime <= new Date()) await ExamEngine.finish(attempt);
    if (attempt.submitted) return { _id: attempt._id, submitted: true };
    const exam: any = await Exam.findById(attempt.examId).select('title visibility publishSettings');
    const { sections, questions } = await paperOf(attempt.examId);
    const responses = await QuestionResponse.find({ attemptId: attempt._id });
    return {
      _id: attempt._id, submitted: false, title: exam?.title ?? '', endsAt: attempt.scheduledEndTime, now: new Date(),
      // In an institution exam leaving the screen is counted, and may end the exam.
      watched: exam?.visibility === 'institution', left: attempt.integrityEvents?.length ?? 0, leaveLimit: exam?.publishSettings?.leaveLimit || 0,
      sections: sections.map((s: any) => ({ _id: s._id, title: s.title })),
      questions: questions.map(paperQuestion),
      answers: responses.map((r: any) => ({
        questionId: r.questionId, selected: answerKeys(r.selectedOption), text: r.descriptiveAnswer ?? '', flagged: !!r.flagged
      }))
    };
  }

  static async saveAnswer(attemptId: unknown, questionId: unknown, userId: Id, body: any) {
    const attempt = await ExamEngine.running(attemptId, userId);
    const question: any = await Question.findOne({ _id: oid(questionId, 'Question'), examId: attempt.examId });
    if (!question) throw new ApiError(404, 'Question not found');
    const update: any = { flagged: !!body.flagged };
    if (question.questionType === 'DESCRIPTIVE') {
      update.descriptiveAnswer = String(body.text ?? '').slice(0, 20000);
      update.selectedOption = '';
    } else {
      const allowed = optionsOf(question).map((o) => o.key as string);
      const picked = [...new Set<string>((Array.isArray(body.selected) ? body.selected : []).map(String))].filter((k) => allowed.includes(k)).sort();
      if (question.questionType === 'SINGLE_CORRECT' && picked.length > 1) throw new ApiError(400, 'Choose one option');
      update.selectedOption = picked.join(',');
    }
    const answered = !!(update.selectedOption || update.descriptiveAnswer?.trim());
    update.status = answered ? (update.flagged ? 'answered_and_marked_for_review' : 'answered') : update.flagged ? 'marked_for_review' : 'not_answered';
    await QuestionResponse.updateOne({ attemptId: attempt._id, questionId: question._id }, { $set: update }, { upsert: true });
    await ExamAttempt.updateOne({ _id: attempt._id }, { lastActivityTime: new Date() });
    return { saved: true };
  }

  /**
   * The student left the exam screen: another app, another tab, or the home screen.
   * It is noted for the teacher, and at the exam's limit the attempt is closed and marked as it stands.
   */
  static async noteEvent(attemptId: unknown, userId: Id, body: any) {
    const attempt = await ExamEngine.running(attemptId, userId);
    if (body.type !== 'left_screen') throw new ApiError(400, 'Unknown event');
    const exam: any = await Exam.findById(attempt.examId).select('visibility publishSettings');
    const limit = exam?.visibility === 'institution' ? exam.publishSettings?.leaveLimit || 0 : 0;
    let left = attempt.integrityEvents?.length ?? 0;
    if (left < 200) {
      const now: any = await ExamAttempt.findOneAndUpdate(
        { _id: attempt._id }, { $push: { integrityEvents: { type: 'left_screen', timestamp: new Date() } } }, { new: true }
      ).select('integrityEvents');
      left = now?.integrityEvents?.length ?? left + 1;
    }
    const ended = limit > 0 && left >= limit;
    if (ended) {
      await ExamAttempt.updateOne({ _id: attempt._id }, { endedForLeaving: true });
      await ExamEngine.finish(attempt);
    }
    return { left, limit, ended };
  }

  static async submit(attemptId: unknown, userId: Id) {
    const attempt: any = await ExamEngine.myAttempt(attemptId, userId);
    if (!attempt.submitted) await ExamEngine.finish(attempt);
    return { attemptId: attempt._id };
  }

  /** Closes an attempt and marks it. Safe to call twice: only the first call does anything. */
  static async finish(attempt: any) {
    const end = new Date(Math.min(Date.now(), attempt.scheduledEndTime.getTime()));
    const claimed = await ExamAttempt.findOneAndUpdate({ _id: attempt._id, submitted: false }, { submitted: true, endTime: end });
    attempt.submitted = true;
    attempt.endTime = attempt.endTime ?? end;
    if (claimed) await ExamEngine.mark(attempt);
  }

  /** Works out the score from the answers and stores it. Run at submission and after each written answer is evaluated. */
  static async mark(attempt: any) {
    const exam: any = await Exam.findById(attempt.examId);
    if (!exam) return;
    const questions = await Question.find({ examId: exam._id });
    const responses = await QuestionResponse.find({ attemptId: attempt._id });
    let score = 0, right = 0, wrong = 0, skipped = 0, pending = 0;
    for (const q of questions as any[]) {
      const r: any = responses.find((x: any) => same(x.questionId, q._id));
      if (q.questionType === 'DESCRIPTIVE') {
        if (!r?.descriptiveAnswer?.trim()) skipped++;
        else if (r.marksAwarded === undefined || r.marksAwarded === null) pending++;
        else score += r.marksAwarded;
        continue;
      }
      const picked = r?.selectedOption ?? '';
      let awarded = 0;
      if (!picked) skipped++;
      else if (picked === q.correctAnswer) { right++; awarded = q.marks ?? 0; }
      else { wrong++; awarded = -(q.negativeMarks ?? 0); }
      score += awarded;
      if (r && r.marksAwarded !== awarded) await QuestionResponse.updateOne({ _id: r._id }, { marksAwarded: awarded });
    }
    const immediate = exam.publishSettings?.resultVisibility === 'IMMEDIATE' || !exam.publishSettings?.resultVisibility;
    const existing = await ExamResult.findOne({ attemptId: attempt._id }).select('published');
    await ExamResult.updateOne({ attemptId: attempt._id }, {
      $set: {
        userId: attempt.userId, examId: exam._id, totalScore: round2(score), maxScore: exam.totalMarks,
        correctCount: right, incorrectCount: wrong, skippedCount: skipped, pendingEvaluation: pending,
        accuracyPercentage: right + wrong ? Math.round((right / (right + wrong)) * 100) : 0,
        timeTakenSeconds: Math.max(0, Math.round(((attempt.endTime ?? new Date()).getTime() - attempt.startTime.getTime()) / 1000)),
        isEvaluated: pending === 0, published: existing ? existing.published : immediate
      }
    }, { upsert: true });
  }

  /* ---------- results ---------- */

  /** The attempt, its exam and whether this person may see the marks. */
  private static async forReading(attemptId: unknown, userId: Id) {
    const attempt: any = await ExamAttempt.findById(oid(attemptId, 'Attempt'));
    if (!attempt) throw new ApiError(404, 'Attempt not found');
    const exam: any = await Exam.findById(attempt.examId);
    if (!exam) throw new ApiError(404, 'Attempt not found');
    const own = same(attempt.userId, userId);
    const staff = await isStaff(exam, userId);
    if (!own && !staff) throw new ApiError(404, 'Attempt not found');
    if (own && !attempt.submitted && attempt.scheduledEndTime <= new Date()) await ExamEngine.finish(attempt);
    if (!attempt.submitted) throw new ApiError(400, 'This exam is still being taken.');
    const result: any = await ExamResult.findOne({ attemptId: attempt._id });
    if (!result) throw new ApiError(404, 'Attempt not found');
    return { attempt, exam, result, own, staff, visible: staff || result.published || resultsOut(exam) };
  }

  static async result(attemptId: unknown, userId: Id) {
    const { attempt, exam, result, own, staff, visible } = await ExamEngine.forReading(attemptId, userId);
    const personal = exam.visibility !== 'institution';
    const base = { attemptId: attempt._id, examId: exam._id, title: exam.title, personal };
    if (!visible) return { ...base, hidden: true };

    const { sections, questions } = await paperOf(exam._id);
    const responses = await QuestionResponse.find({ attemptId: attempt._id });
    const bySection = sections.map((s: any) => {
      const mine = questions.filter((q: any) => same(q.sectionId, s._id));
      let right = 0, score = 0;
      for (const q of mine as any[]) {
        const r: any = responses.find((x: any) => same(x.questionId, q._id));
        if (q.questionType !== 'DESCRIPTIVE' && r?.selectedOption && r.selectedOption === q.correctAnswer) right++;
        score += r?.marksAwarded ?? 0;
      }
      return { title: s.title, right, total: mine.length, score: round2(score), max: round2(mine.reduce((t: number, q: any) => t + (q.marks ?? 0), 0)) };
    }).filter((s: any) => s.total);

    // Earlier and later attempts of the same person, oldest first.
    const all = await ExamResult.find({ examId: exam._id, userId: attempt.userId }).sort({ createdAt: 1 }).select('attemptId totalScore');
    const at = all.findIndex((r: any) => same(r.attemptId, attempt._id));
    const best = Math.max(...all.map((r: any) => r.totalScore));
    return {
      ...base, hidden: false, score: result.totalScore, max: result.maxScore, right: result.correctCount, wrong: result.incorrectCount,
      skipped: result.skippedCount, pending: result.pendingEvaluation, seconds: result.timeTakenSeconds, bySection,
      number: at + 1, attempts: all.length, previous: at > 0 ? (all[at - 1] as any).totalScore : null,
      best: all.length > 1 && result.totalScore === best,
      // In private practice the person marks their own written answers.
      endedForLeaving: !!attempt.endedForLeaving,
      canMark: result.pendingEvaluation > 0 && (personal ? own : staff),
      canRetry: personal && own
    };
  }

  static async solutions(attemptId: unknown, userId: Id) {
    const { attempt, exam, visible } = await ExamEngine.forReading(attemptId, userId);
    if (!visible) throw new ApiError(403, 'Results for this exam have not been released yet.');
    const { sections, questions } = await paperOf(exam._id);
    const responses = await QuestionResponse.find({ attemptId: attempt._id });
    const marked = await QuestionRecord.find({ userId, bookmarked: true, questionId: { $in: questions.map((q: any) => q._id) } }).select('questionId');
    return {
      attemptId: attempt._id, title: exam.title,
      questions: questions.map((q: any) => {
        const r: any = responses.find((x: any) => same(x.questionId, q._id));
        const written = q.questionType === 'DESCRIPTIVE';
        const answered = written ? !!r?.descriptiveAnswer?.trim() : !!r?.selectedOption;
        const state = !answered ? 'skipped' : written ? (r.marksAwarded === undefined || r.marksAwarded === null ? 'pending' : 'marked')
          : r.selectedOption === q.correctAnswer ? 'right' : 'wrong';
        return {
          ...fullQuestion(q), section: (sections.find((s: any) => same(s._id, q.sectionId)) as any)?.title ?? '',
          selected: answerKeys(r?.selectedOption), answer: r?.descriptiveAnswer ?? '', state,
          awarded: answered ? r.marksAwarded ?? null : 0, feedback: r?.feedback ?? '',
          bookmarked: marked.some((m: any) => same(m.questionId, q._id))
        };
      })
    };
  }

  /** This person's finished attempts: of one exam, or of every exam. */
  static async history(userId: Id, examId?: unknown) {
    const filter: any = { userId };
    let title = '';
    if (examId) {
      const exam = await Exam.findById(oid(examId));
      if (!exam) throw new ApiError(404, 'Exam not found');
      filter.examId = exam._id;
      title = exam.title;
    }
    const results = await ExamResult.find(filter).sort({ createdAt: -1 }).limit(200).populate('examId', 'title publishSettings');
    const out = (r: any) => r.published || (!!r.examId && resultsOut(r.examId));
    const best = results.filter(out).reduce((m: number, r: any) => Math.max(m, r.totalScore), -Infinity);
    const counts: Record<string, number> = {};
    for (const r of [...results].reverse() as any[]) counts[String(r.examId?._id)] = (counts[String(r.examId?._id)] ?? 0) + 1;
    const seen: Record<string, number> = {};
    return {
      title,
      attempts: (results as any[]).filter((r) => r.examId).map((r) => {
        const key = String(r.examId._id);
        seen[key] = (seen[key] ?? 0) + 1;
        return {
          attemptId: r.attemptId, examId: r.examId._id, title: r.examId.title, number: counts[key] - seen[key] + 1, at: r.createdAt,
          hidden: !out(r),
          ...(out(r) ? { score: r.totalScore, max: r.maxScore, right: r.correctCount, seconds: r.timeTakenSeconds, pending: r.pendingEvaluation, best: !!examId && r.totalScore === best } : {})
        };
      })
    };
  }

  /* ---------- for teachers ---------- */

  private static async staffExam(examId: unknown, userId: Id) {
    const exam: any = await Exam.findById(oid(examId));
    if (!exam || !(await isStaff(exam, userId))) throw new ApiError(404, 'Exam not found');
    return exam;
  }

  static async submissions(examId: unknown, userId: Id) {
    const exam = await ExamEngine.staffExam(examId, userId);
    if (exam.visibility !== 'institution') throw new ApiError(400, 'This exam is not shared with an institution');
    // Anyone whose time ran out without submitting is closed now, so the lists are complete.
    for (const a of await ExamAttempt.find({ examId: exam._id, submitted: false, scheduledEndTime: { $lte: new Date() } })) await ExamEngine.finish(a);

    const [place, attempts, results, students] = await Promise.all([
      Institution.findById(exam.institutionId).select('name'),
      ExamAttempt.find({ examId: exam._id }).populate('userId', 'displayName avatar'),
      ExamResult.find({ examId: exam._id }),
      InstitutionMember.find({ institutionId: exam.institutionId, status: 'Active', role: 'Student' }).populate('userId', 'displayName avatar')
    ]);
    const row = (a: any) => {
      const r: any = results.find((x: any) => same(x.attemptId, a._id));
      return {
        attemptId: a._id, name: a.userId?.displayName ?? 'Deleted account', avatar: a.userId?.avatar, submittedAt: a.endTime,
        score: r?.totalScore ?? 0, max: r?.maxScore ?? exam.totalMarks, pending: r?.pendingEvaluation ?? 0,
        leftScreen: (a.integrityEvents ?? []).length, endedForLeaving: !!a.endedForLeaving
      };
    };
    const submitted = attempts.filter((a: any) => a.submitted).map(row);
    const started = attempts.map((a: any) => String(a.userId?._id));
    return {
      _id: exam._id, title: exam.title, institution: place?.name ?? '', students: students.length,
      resultsReleased: resultsOut(exam),
      resultsLater: !resultsOut(exam),
      resultsAt: exam.publishSettings?.resultVisibility === 'SCHEDULED' ? exam.publishSettings.resultsAt ?? null : null,
      toEvaluate: submitted.filter((s) => s.pending > 0), done: submitted.filter((s) => s.pending === 0),
      running: attempts.filter((a: any) => !a.submitted).length,
      missing: students.filter((m: any) => m.userId && !started.includes(String(m.userId._id)))
        .map((m: any) => ({ name: m.userId.displayName, avatar: m.userId.avatar }))
    };
  }

  /** Lets the students see their marks, when the exam was published with results held back. */
  static async release(examId: unknown, userId: Id) {
    const exam = await ExamEngine.staffExam(examId, userId);
    await ExamResult.updateMany({ examId: exam._id }, { published: true });
    await Exam.updateOne({ _id: exam._id }, { 'publishSettings.resultVisibility': 'IMMEDIATE' });
  }

  /** May this person mark the written answers of this attempt? */
  private static async forMarking(attemptId: unknown, userId: Id) {
    const attempt: any = await ExamAttempt.findById(oid(attemptId, 'Attempt'));
    const exam: any = attempt && (await Exam.findById(attempt.examId));
    if (!attempt || !exam) throw new ApiError(404, 'Attempt not found');
    const personal = exam.visibility !== 'institution';
    const allowed = personal ? same(attempt.userId, userId) && same(exam.ownerId, userId) : await isStaff(exam, userId);
    if (!allowed) throw new ApiError(404, 'Attempt not found');
    if (!attempt.submitted) throw new ApiError(400, 'This exam is still being taken.');
    return { attempt, exam };
  }

  static async toEvaluate(attemptId: unknown, userId: Id) {
    const { attempt, exam } = await ExamEngine.forMarking(attemptId, userId);
    const questions = await Question.find({ examId: exam._id, questionType: 'DESCRIPTIVE' }).sort({ order: 1 });
    const responses = await QuestionResponse.find({ attemptId: attempt._id });
    const student = await User.findById(attempt.userId).select('displayName');
    return {
      attemptId: attempt._id, examId: exam._id, title: exam.title, name: student?.displayName ?? 'Deleted account',
      own: same(attempt.userId, userId),
      answers: (questions as any[]).map((q) => {
        const r: any = responses.find((x: any) => same(x.questionId, q._id));
        return {
          questionId: q._id, text: q.questionText, max: q.marks ?? 0, modelAnswer: q.modelAnswer ?? '',
          answer: r?.descriptiveAnswer ?? '', awarded: r?.marksAwarded ?? null, feedback: r?.feedback ?? ''
        };
      }).filter((a) => a.answer.trim())
    };
  }

  static async evaluate(attemptId: unknown, questionId: unknown, userId: Id, body: any) {
    const { attempt, exam } = await ExamEngine.forMarking(attemptId, userId);
    const question: any = await Question.findOne({ _id: oid(questionId, 'Question'), examId: exam._id, questionType: 'DESCRIPTIVE' });
    if (!question) throw new ApiError(404, 'Question not found');
    const marks = Number(body.marks);
    if (!(marks >= 0 && marks <= (question.marks ?? 0))) throw new ApiError(400, `Marks must be between 0 and ${question.marks}`);
    const saved = await QuestionResponse.findOneAndUpdate(
      { attemptId: attempt._id, questionId: question._id, descriptiveAnswer: { $regex: /\S/ } },
      { marksAwarded: round2(marks), feedback: text(body.feedback, 2000), evaluatedBy: userId }
    );
    if (!saved) throw new ApiError(400, 'There is no answer to mark');
    await ExamEngine.mark(attempt);
    return { saved: true };
  }
}
