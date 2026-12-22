import mongoose from 'mongoose';
import Exam from '../models/Exam';
import Section from '../models/Section';
import Question from '../models/Question';
import ExamAttempt from '../models/ExamAttempt';
import QuestionResponse from '../models/QuestionResponse';
import ExamResult from '../models/ExamResult';
import QuestionRecord from '../models/QuestionRecord';
import Passage from '../models/Passage';
import ExamAllowance from '../models/ExamAllowance';
import Institution from '../../../models/Institution';
import InstitutionMember from '../../../models/InstitutionMember';
import User from '../../../models/User';
import ApiError from '../../../utils/ApiError';
import { activeMember, mustBeOpen, permissionsOf } from '../../../utils/membership';
import { onlyLooking } from '../../../utils/viewer';
import { NotifyService } from '../../../services/notify.service';
import { pictureOut, storedFile } from '../../../utils/cloudinary';
import { dropFiles } from '../../../utils/files';
import { answerKeys, arrange, isRight, KEYS, optionKeys, outcome, readNumber } from '../marking';
import { standingOf } from './standings';
import type { ReadPaper } from '../import/paper-reader';

/**
 * The exam engine: make, publish, take and mark exams.
 *
 * Rules that everything below relies on:
 *  - Only a draft can be changed. Publishing locks the questions, so an attempt always
 *    refers to the questions the student actually saw.
 *  - The server owns the clock. An attempt has a fixed end time and nothing is saved after it.
 *  - Right answers, explanations and model answers leave the server only in the editor (to those who run the
 *    exam) and in solutions: after the attempt is submitted, results are visible, and nobody can still be taking
 *    the exam (`examOver`). Practice and revision follow the same rule.
 *  - A wrong answer key can be put right after publishing (`correctKey`). Every attempt is then marked again.
 */

const TYPES = ['SINGLE_CORRECT', 'MULTIPLE_CORRECT', 'NUMERIC', 'DESCRIPTIVE'] as const;
/** An attempt a teacher set aside, so that the student could take the exam again, no longer counts anywhere. */
export const COUNTS = { sessionType: { $ne: 'SET_ASIDE' } };
const STAFF = ['Owner', 'Institution Admin'];
const TEACHING = ['Owner', 'Institution Admin', 'Teacher'];
const GRACE_MS = 5000; // an answer sent just before the end may arrive just after it

type Id = mongoose.Types.ObjectId | string;
export const same = (a: unknown, b: unknown) => String(a) === String(b);
export const round2 = (n: number) => Math.round(n * 100) / 100;
export const oid = (value: unknown, what = 'Exam') => {
  if (!mongoose.isValidObjectId(value)) throw new ApiError(404, `${what} not found`);
  return String(value);
};
export const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);
/** Exam rules/instructions: one entry per non-empty line, trimmed and bounded. */
const cleanRules = (value: unknown): string[] => {
  const lines = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/\r?\n/) : [];
  return lines.map((line) => text(line, 500)).filter(Boolean).slice(0, 30);
};
/** The options sent in as right, checked against the question, as they are stored. */
const keyFrom = (question: any, given: unknown) => {
  if (question.questionType === 'DESCRIPTIVE') throw new ApiError(400, 'A written question has no right option');
  if (question.questionType === 'NUMERIC') {
    const ends = (Array.isArray(given) ? given : [given]).filter((x) => String(x ?? '').trim()).slice(0, 2).map(readNumber);
    if (!ends.length || ends.includes(null)) throw new ApiError(400, 'Give the right number');
    return [...new Set(ends as string[])].sort((a, b) => Number(a) - Number(b)).join(',');
  }
  const allowed = optionsOf(question).map((o) => o.key as string);
  const picked = [...new Set<string>((Array.isArray(given) ? given : []).map(String))].filter((k) => allowed.includes(k)).sort();
  if (!picked.length || (question.questionType === 'SINGLE_CORRECT' && picked.length > 1)) throw new ApiError(400, 'Choose the right answer');
  return picked.join(',');
};
/* ---------- who may do what ---------- */

const membership = (institutionId: Id, userId: Id) => activeMember(institutionId, userId);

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
  // Taken down by Mindoviaa: it stays with its owner, who can read it but not take it.
  if (exam.blocked) throw new ApiError(same(exam.ownerId, userId) ? 403 : 404, same(exam.ownerId, userId) ? 'Mindoviaa removed this exam' : 'Exam not found');
  if (exam.visibility === 'institution' && (same(exam.ownerId, userId) || (await membership(exam.institutionId as any, userId)))) await mustBeOpen(exam.institutionId);
  if (same(exam.ownerId, userId)) return exam;
  const m = exam.visibility === 'institution' && exam.institutionId ? await membership(exam.institutionId, userId) : null;
  // Until it opens, an exam exists only for the people who run it.
  if (m && (STAFF.includes(m.role) || windowOf(exam).state !== 'upcoming')) return exam;
  throw new ApiError(404, 'Exam not found');
};

/* ---------- shapes sent to the app ---------- */

/** When it opens and closes: for everybody, or for one student with what a teacher allowed them. */
export const windowOf = (exam: any, allowed?: any) => {
  const startAt: Date | undefined = exam.publishSettings?.startAt;
  let endAt: Date | undefined = exam.publishSettings?.endAt;
  if (endAt && allowed?.extraMinutes) endAt = new Date(endAt.getTime() + allowed.extraMinutes * 60_000);
  if (endAt && allowed?.until > endAt) endAt = allowed.until;
  const now = Date.now();
  const state = startAt && now < startAt.getTime() ? 'upcoming' : endAt && now > endAt.getTime() ? 'closed' : 'open';
  return { startAt: startAt ?? null, endAt: endAt ?? null, state };
};

/** May students see their marks now? Either at once, or from the time the teacher set. Otherwise the teacher releases them. */
export const resultsOut = (exam: any) => {
  const how = exam.publishSettings?.resultVisibility;
  if (how === 'SCHEDULED') return !!exam.publishSettings?.resultsAt && exam.publishSettings.resultsAt.getTime() <= Date.now();
  return how !== 'MANUAL';
};

/**
 * Is the exam over for everybody? Until then the right answers stay hidden, or the first to finish could pass them on.
 * With a closing time: once it has passed. Without one: once every student has taken it. Never while someone is taking it.
 */
export const examOver = async (exam: any) => {
  if (exam.visibility !== 'institution') return true;
  const now = Date.now();
  const endAt: Date | undefined = exam.publishSettings?.endAt;
  if (endAt && now <= endAt.getTime() + GRACE_MS) return false;
  // Someone who may still take it later.
  for (const a of await ExamAllowance.find({ examId: exam._id, until: { $gt: new Date(now) } }).select('userId').lean<any[]>()) {
    if (!(await ExamAttempt.exists({ examId: exam._id, userId: a.userId, ...COUNTS }))) return false;
  }
  if (await ExamAttempt.exists({ examId: exam._id, submitted: false, scheduledEndTime: { $gt: new Date(now - GRACE_MS) } })) return false;
  if (endAt) return true;
  const students = await InstitutionMember.find({ institutionId: exam.institutionId, status: 'Active', role: 'Student' }).distinct('userId');
  return (await ExamAttempt.countDocuments({ examId: exam._id, userId: { $in: students }, ...COUNTS })) >= students.length;
};

const futureTime = (value: unknown, what: string) => {
  const at = new Date(String(value));
  if (Number.isNaN(at.getTime())) throw new ApiError(400, `Choose a valid ${what}`);
  if (at.getTime() <= Date.now()) throw new ApiError(400, `The ${what} has already passed`);
  return at;
};

export const optionsOf = (q: any, keys: string[] = optionKeys(q)) =>
  keys.map((k) => ({ key: k, text: (q.options?.[k] ?? '') as string, image: pictureOut(q.optionImages?.[k]) }));

/** The subject a question was given. Older questions carry a placeholder, which counts as none. */
export const subjectOf = (q: any) => (q.subject && q.subject !== 'Unclassified' ? String(q.subject) : '');

/** A question as the editor and the solutions see it. */
export const fullQuestion = (q: any, keys?: string[]) => ({
  ...paperQuestion(q, keys),
  correct: answerKeys(q.correctAnswer), also: (q.alsoAccepted ?? []).map(answerKeys),
  explanation: q.explanation ?? '', modelAnswer: q.modelAnswer ?? '', subject: subjectOf(q), topic: q.topic ?? '', doubts: q.doubts ?? [],
  cancelled: !!q.cancelled, dropped: !!q.dropped, corrected: !!q.keyChanges?.length
});

/** A question as a student sees it during the exam: nothing that gives the answer away. */
export const paperQuestion = (q: any, keys?: string[]) => ({
  _id: q._id, sectionId: q.sectionId, type: q.questionType, text: q.questionText, image: pictureOut(q.image), passageId: q.passageId ?? null,
  options: optionsOf(q, keys), marks: q.marks ?? 0, negativeMarks: q.negativeMarks ?? 0, partial: !!q.partial,
  // The number printed in a past paper, and how long a written answer may be.
  label: q.label ?? null, wordLimit: q.wordLimit ?? null
});

export const passagesOut = (list: any[]) => list.map((p) => ({ _id: p._id, text: p.text, image: pictureOut(p.image) }));
/** The passages these questions are about. */
export const passagesOf = async (questions: any[]) => {
  const ids = [...new Set(questions.filter((q) => q.passageId).map((q) => String(q.passageId)))];
  if (!ids.length) return [];
  return passagesOut(await Passage.find({ _id: { $in: ids } }).sort({ createdAt: 1 }));
};

/** Sections in order, each with its questions in order. */
const paperOf = async (examId: Id) => {
  const [sections, questions] = await Promise.all([
    Section.find({ examId }).sort({ order: 1, createdAt: 1 }),
    Question.find({ examId }).sort({ order: 1, createdAt: 1 })
  ]);
  const ordered = sections.flatMap((s: any) => questions.filter((q: any) => same(q.sectionId, s._id)));
  return { sections, questions: ordered };
};

/** Questions read from a PDF may come without their answer. They can wait in a draft, but cannot be published. */
const unfinished = (q: any) =>
  q.questionType !== 'DESCRIPTIVE' && (!answerKeys(q.correctAnswer).length || (q.questionType !== 'NUMERIC' && optionKeys(q).length < 2));

const recount = async (examId: Id) => {
  const questions = await Question.find({ examId }).select('marks');
  await Exam.updateOne({ _id: examId }, {
    totalQuestions: questions.length,
    totalMarks: round2(questions.reduce((sum: number, q: any) => sum + (q.marks ?? 0), 0))
  });
};

/* ---------- making an exam ---------- */

/** Pictures just sent with a question, by the name of the place they are for. */
export type Sent = Record<string, Express.Multer.File[] | undefined>;
const urlsOf = (...files: any[]): string[] => files.flatMap((f) => (f?.url ? [f.url] : []));
/**
 * A question as the editor sends it, checked. `had` is the question being changed.
 * A picture is 'new' (it came with this request, under `place`), 'keep' or, for an option, the letter it had before.
 * The address of a picture is never taken from the request: it could be anyone's file.
 */
const readQuestion = (body: any, sent: Sent = {}, had?: any) => {
  const type = TYPES.includes(body.type) ? body.type : 'SINGLE_CORRECT';
  const arrived = (place: string) => {
    const file = storedFile(sent[place]?.[0]);
    if (!file) throw new ApiError(400, 'The picture did not arrive. Choose it again.');
    return file;
  };
  const image = body.image === 'new' ? arrived('image') : body.image === 'keep' ? had?.image : undefined;
  const questionText = text(body.text, 10000);
  if (!questionText && !image) throw new ApiError(400, 'Write the question');
  const marks = Number(body.marks);
  if (!(marks > 0 && marks <= 100)) throw new ApiError(400, 'Marks must be between 0 and 100');
  const data: any = {
    questionType: type, questionText, image, marks: round2(marks), explanation: text(body.explanation, 5000),
    // What practice, revision and progress group questions by.
    subject: text(body.subject, 60) || 'Unclassified', topic: text(body.topic, 60),
    options: undefined, optionImages: undefined, partial: undefined, modelAnswer: undefined, files: urlsOf(image)
  };
  if (type === 'DESCRIPTIVE') {
    return { ...data, correctAnswer: undefined, negativeMarks: 0, modelAnswer: text(body.modelAnswer, 10000), evaluationType: 'MANUAL' };
  }
  const negative = Number(body.negativeMarks || 0);
  if (!(negative >= 0 && negative <= marks)) throw new ApiError(400, 'The marks taken off cannot be more than the marks for the question');
  Object.assign(data, { evaluationType: 'AUTO', negativeMarks: round2(negative) });
  if (type === 'NUMERIC') return { ...data, correctAnswer: keyFrom({ questionType: type }, body.correct) };

  const given = (Array.isArray(body.options) ? body.options : []).map((o: any, i: number) => {
    const from = typeof o === 'string' ? { text: o } : (o ?? {});
    const picture = from.image === 'new' ? arrived(`option${i}`) : typeof from.image === 'string' && KEYS.includes(from.image as any) ? had?.optionImages?.[from.image] : undefined;
    return { text: text(from.text, 1000), picture };
  });
  const empty = (o?: { text: string; picture?: unknown }) => !!o && !o.text && !o.picture;
  while (empty(given[given.length - 1])) given.pop();
  if (given.length < 2 || given.length > KEYS.length || given.some(empty)) throw new ApiError(400, `Give 2 to ${KEYS.length} options, with none left empty`);
  const allowed = KEYS.slice(0, given.length) as readonly string[];
  const correct = [...new Set<string>((Array.isArray(body.correct) ? body.correct : []).map(String))].filter((k) => allowed.includes(k)).sort();
  if (type === 'SINGLE_CORRECT' && correct.length !== 1) throw new ApiError(400, 'Choose the right answer');
  if (type === 'MULTIPLE_CORRECT' && correct.length < 1) throw new ApiError(400, 'Choose the right answers');
  const pictures = Object.fromEntries(given.flatMap((o: any, i: number) => (o.picture ? [[KEYS[i], o.picture]] : [])));
  return {
    ...data, correctAnswer: correct.join(','), partial: type === 'MULTIPLE_CORRECT' && body.partial === true ? true : undefined,
    options: Object.fromEntries(given.map((o: any, i: number) => [KEYS[i], o.text])),
    optionImages: Object.keys(pictures).length ? pictures : undefined, files: urlsOf(image, ...Object.values(pictures))
  };
};

/** The passage a question is sent with: one of the exam's, changed or not, or a new one. Changing it changes it for all its questions. */
const savePassage = async (examId: Id, given: any, sent: Sent) => {
  if (!given || typeof given !== 'object') return undefined;
  const had: any = given._id ? await Passage.findOne({ _id: oid(given._id, 'Passage'), examId }) : null;
  if (given._id && !had) throw new ApiError(404, 'Passage not found');
  const image = given.image === 'new' ? storedFile(sent.passage?.[0]) : given.image === 'keep' ? had?.image : undefined;
  const words = text(given.text, 10000);
  if (!words && !image) throw new ApiError(400, 'Write the passage');
  const fields = { examId, text: words, image, files: urlsOf(image) };
  if (!had) return (await Passage.create(fields))._id;
  const before = urlsOf(had.image);
  had.set(fields);
  await had.save();
  await dropFiles(before);
  return had._id;
};
/** Passages nothing is about any more. */
const dropPassages = async (examId: Id) => {
  const used = await Question.distinct('passageId', { examId });
  const gone = await Passage.find({ examId, _id: { $nin: used } });
  if (!gone.length) return;
  await Passage.deleteMany({ _id: { $in: gone.map((p: any) => p._id) } });
  await dropFiles(gone.flatMap((p: any) => urlsOf(p.image)));
};

/** What a question is, apart from the exam it stands in. */
const OF_A_QUESTION = [
  'questionType', 'questionText', 'options', 'image', 'optionImages', 'files', 'partial', 'correctAnswer', 'alsoAccepted', 'wordLimit', 'marks', 'negativeMarks',
  'explanation', 'modelAnswer', 'evaluationType', 'subject', 'topic', 'doubts'
];
export type Pack = { durationMinutes: number; description?: string; instructions?: string[]; passages: { text: string; image?: any; files?: string[] }[]; sections: { title: string; questions: any[] }[] };
/** Everything in an exam, free of the database. `sound`: without the questions found faulty after publishing. */
const packOf = async (exam: any, sound = false): Promise<Pack> => {
  const { sections, questions } = await paperOf(exam._id);
  const passages: any[] = await Passage.find({ examId: exam._id }).sort({ createdAt: 1 }).lean();
  return {
    durationMinutes: exam.durationMinutes,
    ...(exam.description ? { description: exam.description } : {}),
    ...(exam.instructions?.length ? { instructions: exam.instructions } : {}),
    passages: passages.map((p) => ({ text: p.text, image: p.image, files: p.files })),
    sections: sections.map((s: any) => ({
      title: s.title,
      questions: questions.filter((q: any) => same(q.sectionId, s._id) && !(sound && q.cancelled)).map((q: any) => {
        const o = q.toObject();
        const at = passages.findIndex((p) => same(p._id, q.passageId));
        return { ...Object.fromEntries(OF_A_QUESTION.filter((k) => o[k] !== undefined).map((k) => [k, o[k]])), ...(at >= 0 ? { passage: at } : {}) };
      })
    }))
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

  /** Everything the editor needs: for the owner, and once it is published for the others who run the exam (to correct its answers). */
  static async forEditing(examId: unknown, userId: Id) {
    const found = await Exam.findById(oid(examId));
    const exam: any = found?.status === 'published' && !same(found.ownerId, userId) ? await ExamEngine.staffExam(examId, userId) : await ownedExam(examId, userId);
    const { sections, questions } = await paperOf(exam._id);
    const attempts = await ExamAttempt.countDocuments({ examId: exam._id, ...COUNTS });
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
      _id: exam._id, title: exam.title, description: exam.description ?? '', instructions: exam.instructions ?? [], language: exam.language ?? 'english',
      durationMinutes: exam.durationMinutes, status: exam.status,
      totalQuestions: questions.length, totalMarks: round2(questions.reduce((s: number, q: any) => s + (q.marks ?? 0), 0)),
      attempts,
      sections: sections.map((s: any) => ({ _id: s._id, title: s.title })),
      passages: await passagesOf(questions),
      questions: questions.map((q: any) => fullQuestion(q))
    };
  }

  static async mustBeMyDraft(examId: unknown, userId: Id) {
    await draftExam(examId, userId);
  }

  static async update(examId: unknown, userId: Id, body: any) {
    const exam = await draftExam(examId, userId);
    if (body.title !== undefined) {
      exam.title = text(body.title, 150);
      if (!exam.title) throw new ApiError(400, 'Give the exam a title');
    }
    if (body.description !== undefined) {
      exam.description = text(body.description, 2000);
    }
    if (body.instructions !== undefined) {
      exam.instructions = cleanRules(body.instructions);
    }
    if (body.language !== undefined) {
      const lang = String(body.language).toLowerCase();
      if (!['english', 'hindi', 'bilingual'].includes(lang)) throw new ApiError(400, 'Choose a valid language');
      exam.language = lang;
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
    const pictures = await Question.distinct('files', { examId: exam._id, sectionId: gone._id });
    await Question.deleteMany({ examId: exam._id, sectionId: gone._id });
    await dropPassages(exam._id);
    await dropFiles(pictures);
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

  static async addQuestion(examId: unknown, userId: Id, body: any, sent?: Sent) {
    const exam = await draftExam(examId, userId);
    const section = await Section.findOne({ _id: oid(body.sectionId, 'Section'), examId: exam._id });
    if (!section) throw new ApiError(404, 'Section not found');
    const count = await Question.countDocuments({ examId: exam._id });
    if (count >= 300) throw new ApiError(400, 'An exam can have up to 300 questions');
    const last = await Question.findOne({ examId: exam._id, sectionId: section._id }).sort({ order: -1 }).select('order');
    const data = readQuestion(body, sent);
    const passageId = await savePassage(exam._id, body.passage, sent ?? {});
    const question = await Question.create({
      ...data, passageId, examId: exam._id, sectionId: section._id, order: (last?.order ?? -1) + 1, status: 'draft'
    });
    await recount(exam._id);
    return fullQuestion(question);
  }

  static async updateQuestion(examId: unknown, questionId: unknown, userId: Id, body: any, sent?: Sent) {
    const exam = await draftExam(examId, userId);
    const question = await Question.findOne({ _id: oid(questionId, 'Question'), examId: exam._id });
    if (!question) throw new ApiError(404, 'Question not found');
    const before: string[] = question.files ?? [];
    const data = readQuestion(body, sent, question);
    // A second right answer belongs to the first: with another one it means nothing.
    if (question.alsoAccepted && (data.questionType !== question.questionType || data.correctAnswer !== question.correctAnswer)) question.alsoAccepted = undefined;
    // A request that says nothing about the passage leaves it as it is.
    const passageId = body.passage === undefined ? question.passageId : await savePassage(exam._id, body.passage, sent ?? {});
    question.set({ ...data, passageId, doubts: undefined });
    await question.save();
    await dropPassages(exam._id);
    await dropFiles(before);
    await recount(exam._id);
    return fullQuestion(question);
  }

  /** Ticks the right answers of a question without opening it, or marks it as looked at. */
  static async checkQuestion(examId: unknown, questionId: unknown, userId: Id, body: any) {
    const exam = await draftExam(examId, userId);
    const question: any = await Question.findOne({ _id: oid(questionId, 'Question'), examId: exam._id });
    if (!question) throw new ApiError(404, 'Question not found');
    if (body.correct !== undefined) {
      const correct = keyFrom(question, body.correct);
      if (correct !== question.correctAnswer) question.alsoAccepted = undefined;
      question.correctAnswer = correct;
    }
    if (body.checked) question.doubts = undefined;
    await question.save();
    return fullQuestion(question);
  }

  /** The same marks for every question with options. */
  static async markAll(examId: unknown, userId: Id, body: any) {
    const exam = await draftExam(examId, userId);
    const marks = round2(Number(body.marks)), negative = round2(Number(body.negativeMarks || 0));
    if (!(marks > 0 && marks <= 100)) throw new ApiError(400, 'Marks must be between 0 and 100');
    if (!(negative >= 0 && negative <= marks)) throw new ApiError(400, 'The marks taken off cannot be more than the marks for the question');
    await Question.updateMany({ examId: exam._id, questionType: { $ne: 'DESCRIPTIVE' } }, { marks, negativeMarks: negative });
    await recount(exam._id);
  }

  /** A draft made from the questions read out of a PDF. */
  static async createFromPaper(userId: Id, paper: ReadPaper) {
    const exam = await Exam.create({
      title: paper.title, ownerId: userId, status: 'draft', visibility: 'private',
      examCategory: 'PERSONAL', durationMinutes: paper.durationMinutes ?? 60
    });
    try {
      for (const [order, s] of paper.sections.entries()) {
        const section = await Section.create({ examId: exam._id, title: s.title, order });
        await Question.insertMany(s.questions.map((q, i) => ({
          examId: exam._id, sectionId: section._id, order: i, status: 'draft', questionType: q.type, questionText: q.text || `Question ${q.number}`,
          options: q.options.length ? Object.fromEntries(q.options.map((o, at) => [KEYS[at], o])) : undefined,
          correctAnswer: q.correct.join(',') || undefined, marks: q.marks, negativeMarks: q.negativeMarks, explanation: q.explanation,
          modelAnswer: q.modelAnswer || undefined, evaluationType: q.type === 'DESCRIPTIVE' ? 'MANUAL' : 'AUTO',
          subject: s.subject || 'Unclassified', doubts: q.doubts.length ? q.doubts : undefined
        })));
      }
      await recount(exam._id);
    } catch (e) {
      await ExamEngine.remove(exam._id, userId);
      throw e;
    }
    return { _id: exam._id };
  }

  static async removeQuestion(examId: unknown, questionId: unknown, userId: Id) {
    const exam = await draftExam(examId, userId);
    const gone = await Question.findOneAndDelete({ _id: oid(questionId, 'Question'), examId: exam._id });
    if (!gone) throw new ApiError(404, 'Question not found');
    await QuestionRecord.deleteMany({ questionId: gone._id });
    await dropPassages(exam._id);
    await dropFiles(gone.files ?? []);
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
    const open = questions.filter(unfinished).length;
    if (open) throw new ApiError(400, open === 1 ? 'One question has no right answer yet.' : `${open} questions have no right answer yet.`);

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
      exam.publishSettings = { startAt, endAt, durationMinutes: exam.durationMinutes, resultVisibility: results, resultsAt, leaveLimit, hideRank: body.showRank === false } as any;
    } else {
      exam.visibility = 'private';
      exam.examCategory = 'PERSONAL';
      exam.institutionId = undefined;
      exam.publishSettings = { startAt, resultVisibility: 'IMMEDIATE' } as any;
    }
    const order = (mixed: unknown) => (mixed === true ? 'random' : 'fixed') as 'random' | 'fixed';
    exam.randomization = { sectionOrder: 'fixed', questionOrder: order(body.shuffleQuestions), optionOrder: order(body.shuffleOptions) };
    exam.status = 'published';
    exam.totalQuestions = questions.length;
    exam.totalMarks = round2(questions.reduce((s: number, q: any) => s + (q.marks ?? 0), 0));
    await exam.save();
    if (exam.institutionId) {
      await NotifyService.send(await NotifyService.membersOf(exam.institutionId, { role: 'Student' }), {
        kind: 'exam', title: `New exam: ${exam.title}`, body: startAt ? `Opens ${startAt.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}` : 'You can take it now',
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
    await Question.updateMany({ examId: exam._id }, { $unset: { cancelled: 1, keyChanges: 1 } });
    return { _id: exam._id, status: exam.status };
  }

  /** A private draft with the same sections and questions. */
  static async copy(examId: unknown, userId: Id) {
    const from = await ownedExam(examId, userId);
    return ExamEngine.unpack({ title: `${from.title} (copy)`.slice(0, 150), pack: await packOf(from) }, userId);
  }

  /**
   * An exam as it is sent to somebody in a chat, right answers included. The owner may send theirs, and in an institution
   * also whoever runs the exam, and a student who has taken it. One given to an institution can be sent only when its
   * answers are open to all: anything earlier would hand them out before the exam.
   */
  static async shareable(examId: unknown, userId: Id) {
    const exam: any = await Exam.findById(oid(examId));
    if (!exam) throw new ApiError(404, 'Exam not found');
    const owner = same(exam.ownerId, userId);
    if (exam.blocked) throw new ApiError(owner ? 403 : 404, owner ? 'Mindoviaa removed this exam' : 'Exam not found');
    if (exam.status === 'published' && exam.visibility === 'institution') {
      if (!owner && !(await isStaff(exam, userId))) {
        if (!(await membership(exam.institutionId, userId))) throw new ApiError(404, 'Exam not found');
        const taken: any = await ExamAttempt.findOne({ examId: exam._id, userId, submitted: true, ...COUNTS }).select('_id');
        if (!taken) throw new ApiError(403, 'Take this exam before you share it');
        if (!(await ExamEngine.forReading(taken._id, userId)).visible) throw new ApiError(403, 'You can share this exam once its results are out');
      }
      await mustBeOpen(exam.institutionId);
      if (!(await examOver(exam))) throw new ApiError(403, 'You can share this exam once it is over for everyone');
    } else if (!owner) throw new ApiError(404, 'Exam not found');
    return exam;
  }

  static async forSharing(examId: unknown, userId: Id) {
    const exam = await ExamEngine.shareable(examId, userId);
    const pack = await packOf(exam, true);
    const all = pack.sections.flatMap((s) => s.questions);
    if (!all.length) throw new ApiError(400, 'There are no questions in this exam yet');
    return {
      title: exam.title as string, pack, questions: all.length, marks: round2(all.reduce((n: number, q: any) => n + (q.marks ?? 0), 0)),
      files: [...new Set<string>([...all, ...pack.passages].flatMap((x: any) => x.files ?? []))]
    };
  }

  /**
   * A private exam of the person's own made from a packed one. `sharedFrom`: it came in a chat, and can be taken at once
   * if every question has its answer; asked for again, the same exam is given.
   */
  static async unpack({ title, pack }: { title: string; pack: Pack }, userId: Id, sharedFrom?: Id) {
    const ready = !!sharedFrom && !pack.sections.some((s) => s.questions.some(unfinished));
    // A draft until everything is in it.
    const exam: any = await Exam.create({
      title, ownerId: userId, status: 'draft', visibility: 'private', examCategory: 'PERSONAL', durationMinutes: pack.durationMinutes,
      description: pack.description, instructions: pack.instructions, sharedFrom
    });
    try {
      const passages: Id[] = [];
      for (const p of pack.passages) passages.push((await Passage.create({ ...p, examId: exam._id }))._id);
      for (const [order, s] of pack.sections.entries()) {
        const section = await Section.create({ examId: exam._id, title: s.title, order });
        if (!s.questions.length) continue;
        await Question.insertMany(s.questions.map(({ passage, doubts, ...q }: any, i: number) => ({
          ...q, examId: exam._id, sectionId: section._id, order: i, status: 'draft', passageId: passage === undefined ? undefined : passages[passage],
          doubts: ready ? undefined : doubts
        })));
      }
      await recount(exam._id);
      if (ready) await Exam.updateOne({ _id: exam._id }, { status: 'published', publishSettings: { resultVisibility: 'IMMEDIATE' } });
    } catch (e) {
      await ExamEngine.remove(exam._id, userId);
      throw e;
    }
    return { _id: exam._id, status: ready ? 'published' : 'draft' };
  }

  static async remove(examId: unknown, userId: Id) {
    const exam = await ownedExam(examId, userId);
    if (exam.visibility === 'institution' && (await ExamAttempt.exists({ examId: exam._id, userId: { $ne: userId } }))) {
      throw new ApiError(400, 'Students have taken this exam, so it cannot be deleted.');
    }
    const attempts = await ExamAttempt.find({ examId: exam._id }).select('_id');
    const ids = attempts.map((a: any) => a._id);
    const questionIds = (await Question.find({ examId: exam._id }).select('_id')).map((q: any) => q._id);
    const pictures = [...(await Question.distinct('files', { examId: exam._id })), ...(await Passage.distinct('files', { examId: exam._id }))];
    await Promise.all([
      QuestionRecord.deleteMany({ questionId: { $in: questionIds } }),
      QuestionResponse.deleteMany({ attemptId: { $in: ids } }), ExamResult.deleteMany({ examId: exam._id }),
      ExamAttempt.deleteMany({ examId: exam._id }), Question.deleteMany({ examId: exam._id }),
      Section.deleteMany({ examId: exam._id }), Passage.deleteMany({ examId: exam._id }), ExamAllowance.deleteMany({ examId: exam._id }),
      Exam.deleteOne({ _id: exam._id })
    ]);
    await dropFiles(pictures);
  }

  /* ---------- lists ---------- */

  static async mine(userId: Id) {
    const exams = await Exam.find({ ownerId: userId }).sort({ updatedAt: -1 });
    const ids = exams.map((e: any) => e._id);
    const [done, running] = await Promise.all([
      // This person's own results per exam: how many, the best and the most recent.
      ExamResult.aggregate([
        { $match: { userId: new mongoose.Types.ObjectId(String(userId)), examId: { $in: ids }, setAside: { $ne: true } } }, { $sort: { createdAt: 1 } },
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
    await mustBeOpen(institutionId);
    const exams = await Exam.find({ institutionId, status: 'published', visibility: 'institution', blocked: { $ne: true } }).sort({ createdAt: -1 });
    const ids = exams.map((e: any) => e._id);
    const mine = await ExamAttempt.find({ userId, examId: { $in: ids }, ...COUNTS }).select('examId submitted scheduledEndTime');
    const allowed = await ExamAllowance.find({ userId, examId: { $in: ids } });
    const runs = (e: any) => same(e.ownerId, userId) || STAFF.includes(m.role);
    // Students get an exam in their list only once it has opened.
    return exams.filter((e: any) => runs(e) || windowOf(e).state !== 'upcoming').map((e: any) => {
      const a: any = mine.find((x: any) => same(x.examId, e._id));
      return {
        _id: e._id, title: e.title, questions: e.totalQuestions, marks: e.totalMarks, durationMinutes: e.durationMinutes,
        ...windowOf(e, allowed.find((x: any) => same(x.examId, e._id))), staff: runs(e),
        mine: !a ? 'none' : a.submitted || a.scheduledEndTime <= new Date() ? 'done' : 'running', attemptId: a?._id ?? null
      };
    });
  }

  /* ---------- taking an exam ---------- */

  /** The "before you start" screen. */
  static async summary(examId: unknown, userId: Id) {
    const exam = await openExam(examId, userId);
    const questions = await Question.find({ examId: exam._id }).select('marks negativeMarks questionType');
    const attempts = await ExamAttempt.find({ examId: exam._id, userId, ...COUNTS }).sort({ startTime: -1 });
    const allowed: any = await ExamAllowance.findOne({ examId: exam._id, userId });
    const running: any = attempts.find((a: any) => !a.submitted && a.scheduledEndTime > new Date());
    const personal = exam.visibility !== 'institution';
    const w = windowOf(exam, allowed);
    const everyone = windowOf(exam);
    const extra = allowed?.extraMinutes ?? 0;
    const blocked = running ? '' : w.state === 'upcoming' ? 'This exam has not opened yet.'
      : w.state === 'closed' ? 'This exam has closed.'
      : !personal && attempts.length ? 'You have already taken this exam.' : '';
    const objective = questions.filter((q: any) => q.questionType !== 'DESCRIPTIVE');
    const uniform = (pick: (q: any) => number) => (objective.length && objective.every((q: any) => pick(q) === pick(objective[0])) ? pick(objective[0]) : null);
    return {
      _id: exam._id, title: exam.title, description: exam.description ?? '', instructions: exam.instructions ?? [], language: exam.language ?? 'english',
      questions: questions.length, marks: exam.totalMarks, durationMinutes: exam.durationMinutes + extra, extraMinutes: extra,
      canShare: !onlyLooking() && (await ExamEngine.shareable(exam._id, userId).then(() => true, () => false)),
      personal, owner: same(exam.ownerId, userId), staff: await isStaff(exam, userId), ...w,
      // Filled only when every objective question is marked the same way.
      marksEach: uniform((q) => q.marks ?? 0), negativeEach: uniform((q) => q.negativeMarks ?? 0),
      written: questions.length - objective.length,
      // Everyone's clock runs from the start time when the exam is open for exactly as long as it takes.
      fixedClock: !!everyone.startAt && !!everyone.endAt && everyone.state !== 'closed' && everyone.endAt.getTime() - everyone.startAt.getTime() === exam.durationMinutes * 60_000,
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
    const allowed: any = personal ? null : await ExamAllowance.findOne({ examId: exam._id, userId });
    const w = windowOf(exam, allowed);
    if (w.state === 'upcoming') throw new ApiError(400, 'This exam has not opened yet.');
    if (w.state === 'closed') throw new ApiError(400, 'This exam has closed.');
    const earlier: any = personal ? null : await ExamAttempt.findOne({ examId: exam._id, userId, ...COUNTS }).select('submitted');
    if (earlier?.submitted) throw new ApiError(400, 'You have already taken this exam.');
    if (earlier) return { attemptId: earlier._id }; // started a moment ago by a second tap
    let endsAt = new Date(Date.now() + (exam.durationMinutes + (allowed?.extraMinutes ?? 0)) * 60_000);
    // Someone allowed in after it closed gets the full time, whenever they start.
    const late = windowOf(exam).state === 'closed' && allowed?.until > new Date();
    if (w.endAt && w.endAt < endsAt && !late) endsAt = w.endAt;
    try {
      const attempt = await ExamAttempt.create({
        userId, examId: exam._id, sessionType: personal ? 'PERSONAL_LEARNING' : 'INSTITUTION', startTime: new Date(), scheduledEndTime: endsAt
      });
      return { attemptId: attempt._id };
    } catch (e: any) {
      if (e?.code !== 11000) throw e;
      // Started twice at the same moment: the database kept the first, and both get that one.
      const first = await ExamAttempt.findOne({ examId: exam._id, userId, submitted: false });
      if (!first) throw new ApiError(400, 'You have already taken this exam.');
      return { attemptId: first._id };
    }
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
    const exam: any = await Exam.findById(attempt.examId).select('title visibility publishSettings randomization');
    const { sections, questions } = await paperOf(attempt.examId);
    const responses = await QuestionResponse.find({ attemptId: attempt._id });
    return {
      _id: attempt._id, submitted: false, title: exam?.title ?? '', endsAt: attempt.scheduledEndTime, now: new Date(),
      // In an institution exam leaving the screen is counted, and may end the exam.
      watched: exam?.visibility === 'institution', left: attempt.integrityEvents?.length ?? 0, leaveLimit: exam?.publishSettings?.leaveLimit || 0,
      sections: sections.map((s: any) => ({ _id: s._id, title: s.title })),
      passages: await passagesOf(questions),
      questions: arrange(exam, attempt._id, questions).map(({ q, keys }) => paperQuestion(q, keys)),
      answers: responses.map((r: any) => ({
        questionId: r.questionId, selected: r.descriptiveAnswer ? [] : answerKeys(r.selectedOption), text: r.descriptiveAnswer ?? '', flagged: !!r.flagged, rev: r.rev ?? 0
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
    } else if (question.questionType === 'NUMERIC') {
      // What was typed is kept as typed ("2." while still writing); only a whole number or decimal counts as an answer.
      update.descriptiveAnswer = String(body.text ?? '').slice(0, 30);
      update.selectedOption = readNumber(body.text) ?? '';
    } else {
      const allowed = optionsOf(question).map((o) => o.key as string);
      const picked = [...new Set<string>((Array.isArray(body.selected) ? body.selected : []).map(String))].filter((k) => allowed.includes(k)).sort();
      if (question.questionType === 'SINGLE_CORRECT' && picked.length > 1) throw new ApiError(400, 'Choose one option');
      update.selectedOption = picked.join(',');
    }
    const answered = !!(update.selectedOption || (question.questionType === 'DESCRIPTIVE' && update.descriptiveAnswer?.trim()));
    update.status = answered ? (update.flagged ? 'answered_and_marked_for_review' : 'answered') : update.flagged ? 'marked_for_review' : 'not_answered';
    const where: any = { attemptId: attempt._id, questionId: question._id };
    const rev = Number(body.rev);
    if (Number.isFinite(rev) && rev > 0) {
      // A slow request can arrive after the one that replaced it. Only a newer answer replaces what is stored.
      update.rev = rev;
      where.$or = [{ rev: { $exists: false } }, { rev: { $lt: rev } }];
    }
    try {
      await QuestionResponse.updateOne(where, { $set: update }, { upsert: true });
    } catch (e: any) {
      if (e?.code !== 11000) throw e;
      // Either a newer answer is already there, or two first answers met: then this one is tried once more.
      await QuestionResponse.updateOne(where, { $set: update });
    }
    const open = await ExamAttempt.updateOne({ _id: attempt._id, submitted: false }, { lastActivityTime: new Date() });
    // Submitted while this answer was being stored: it was in time, so it counts.
    if (!open.matchedCount) await ExamEngine.mark(await ExamAttempt.findById(attempt._id));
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
    const claimed = await ExamAttempt.findOneAndUpdate({ _id: attempt._id, submitted: false }, { submitted: true, endTime: end, toMark: true });
    attempt.submitted = true;
    attempt.endTime = attempt.endTime ?? end;
    if (claimed) await ExamEngine.mark(attempt);
  }

  /**
   * Works out the score from the answers and stores it. Run at submission, after each written answer is evaluated,
   * and when the answer key is corrected. If the key changes while this runs, it starts again with the new one.
   */
  static async mark(attempt: any): Promise<void> {
    for (let tries = 0; tries < 5; tries++) {
      const exam: any = await Exam.findById(attempt.examId);
      if (exam) await ExamEngine.score(attempt, exam);
      const now: any = exam && (await Exam.findById(exam._id).select('keyVersion'));
      if ((now?.keyVersion ?? 0) === (exam?.keyVersion ?? 0)) break;
    }
    await ExamAttempt.updateOne({ _id: attempt._id }, { $unset: { toMark: 1 } });
  }

  private static async score(attempt: any, exam: any) {
    const questions = await Question.find({ examId: exam._id });
    const responses = await QuestionResponse.find({ attemptId: attempt._id });
    let score = 0, right = 0, wrong = 0, partial = 0, skipped = 0, pending = 0;
    for (const q of questions as any[]) {
      const r: any = responses.find((x: any) => same(x.questionId, q._id));
      const { state, marks } = outcome(q, r);
      score += marks ?? 0;
      if (state === 'right' || (state === 'cancelled' && q.questionType !== 'DESCRIPTIVE')) right++;
      else if (state === 'wrong') wrong++;
      else if (state === 'partial') partial++;
      else if (state === 'skipped') skipped++;
      else if (state === 'pending') pending++;
      // What a teacher gave a written answer is never written over.
      if (r && q.questionType !== 'DESCRIPTIVE' && r.marksAwarded !== marks) await QuestionResponse.updateOne({ _id: r._id }, { marksAwarded: marks });
    }
    const existing = await ExamResult.findOne({ attemptId: attempt._id }).select('published');
    await ExamResult.updateOne({ attemptId: attempt._id }, {
      $set: {
        userId: attempt.userId, examId: exam._id, totalScore: round2(score), maxScore: exam.totalMarks,
        correctCount: right, incorrectCount: wrong, skippedCount: skipped, partialCount: partial, pendingEvaluation: pending,
        accuracyPercentage: right + wrong + partial ? Math.round((right / (right + wrong + partial)) * 100) : 0,
        timeTakenSeconds: Math.max(0, Math.round(((attempt.endTime ?? new Date()).getTime() - attempt.startTime.getTime()) / 1000)),
        isEvaluated: pending === 0, published: existing?.published || resultsOut(exam)
      }
    }, { upsert: true });
  }

  /* ---------- a wrong answer key ---------- */

  /**
   * Puts the key of a published question right. Body: correct (the right options), or cancelled (true gives everyone
   * full marks for it, false takes that back). Every attempt is marked again, and students who can already see their
   * marks are told when theirs changed. Who changed what is kept on the question.
   */
  static async correctKey(examId: unknown, questionId: unknown, userId: Id, body: any) {
    const exam = await ExamEngine.staffExam(examId, userId);
    if (exam.status !== 'published') throw new ApiError(400, 'This exam is still a draft. Change the question itself.');
    const question: any = await Question.findOne({ _id: oid(questionId, 'Question'), examId: exam._id });
    if (!question) throw new ApiError(404, 'Question not found');
    const from = { correct: question.correctAnswer ?? '', cancelled: !!question.cancelled };
    const to = {
      correct: body.correct === undefined ? from.correct : keyFrom(question, body.correct),
      cancelled: body.cancelled === undefined ? from.cancelled : body.cancelled === true
    };
    if (to.correct === from.correct && to.cancelled === from.cancelled) return { changed: 0 };

    const before = await ExamResult.find({ examId: exam._id }).select('attemptId totalScore').lean<any[]>();
    // Noted first, so that marking cut short by a restart is finished by the server's regular job.
    await Exam.updateOne({ _id: exam._id }, { remarking: true });
    await Question.updateOne({ _id: question._id }, {
      $set: { cancelled: to.cancelled, ...(to.correct ? { correctAnswer: to.correct } : {}) },
      ...(to.correct !== from.correct ? { $unset: { alsoAccepted: 1 } } : {}),
      $push: { keyChanges: { by: userId, at: new Date(), from, to } }
    });
    await Exam.updateOne({ _id: exam._id }, { $inc: { keyVersion: 1 } });
    await ExamEngine.remark(exam._id);

    const after = await ExamResult.find({ examId: exam._id }).lean<any[]>();
    const moved = after.filter((r) => before.some((b) => same(b.attemptId, r.attemptId) && b.totalScore !== r.totalScore));
    if (exam.visibility === 'institution') {
      for (const r of moved) {
        if (!r.published && !resultsOut(exam)) continue;
        await NotifyService.send([r.userId], {
          kind: 'exam', title: `Marks changed: ${exam.title}`, body: `An answer was corrected. You now have ${r.totalScore} of ${r.maxScore}.`,
          screen: 'result', params: { id: String(r.attemptId) }
        }, userId);
      }
    }
    return { changed: moved.length };
  }

  /** Marks every finished attempt of an exam again with the key as it is now, and puts what was learned from it right. */
  static async remark(examId: Id) {
    const version = ((await Exam.findById(examId).select('keyVersion')) as any)?.keyVersion ?? 0;
    for (const q of (await Question.find({ examId, 'keyChanges.0': { $exists: true }, questionType: { $ne: 'DESCRIPTIVE' } })) as any[]) {
      for (const r of (await QuestionRecord.find({ questionId: q._id, lastState: { $in: ['right', 'wrong'] }, lastPicked: { $nin: [null, ''] } })) as any[]) {
        const state = isRight(q, r.lastPicked) ? 'right' : 'wrong';
        if (state === r.lastState) continue;
        const wrong = Math.max(0, r.wrong + (state === 'wrong' ? 1 : -1));
        const set: any = { lastState: state, wrong, right: Math.max(0, r.right + (state === 'right' ? 1 : -1)), streak: 0 };
        // It goes into revision as missed, or leaves it if it was never really missed.
        if (state === 'wrong') set.dueAt = new Date();
        else if (!wrong) set.dueAt = null;
        await QuestionRecord.updateOne({ _id: r._id, lastState: r.lastState, lastAt: r.lastAt }, { $set: set });
      }
    }
    const attempts = await ExamAttempt.find({ examId, submitted: true });
    for (let i = 0; i < attempts.length; i += 10) await Promise.all(attempts.slice(i, i + 10).map((a: any) => ExamEngine.mark(a)));
    await Exam.updateOne({ _id: examId, keyVersion: version || { $in: [0, null] } }, { $unset: { remarking: 1 } });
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
    if ((!own && !staff) || (attempt.sessionType === 'SET_ASIDE' && !staff)) throw new ApiError(404, 'Attempt not found');
    // A person's own results stay theirs. Other people's are part of the institution, and close with it.
    if (!own && exam.visibility === 'institution') await mustBeOpen(exam.institutionId);
    if (own && !attempt.submitted && attempt.scheduledEndTime <= new Date()) await ExamEngine.finish(attempt);
    if (!attempt.submitted) throw new ApiError(400, 'This exam is still being taken.');
    let result: any = await ExamResult.findOne({ attemptId: attempt._id });
    if (!result) {
      // Closed, but the server stopped before the marks were worked out.
      await ExamEngine.mark(attempt);
      result = await ExamResult.findOne({ attemptId: attempt._id });
    }
    if (!result) throw new ApiError(404, 'Attempt not found');
    const visible = staff || result.published || resultsOut(exam);
    return { attempt, exam, result, own, staff, visible, answers: visible && (staff || (await examOver(exam))) };
  }

  static async result(attemptId: unknown, userId: Id) {
    const { attempt, exam, result, own, staff, visible, answers } = await ExamEngine.forReading(attemptId, userId);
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
        const { state, marks } = outcome(q, r);
        if (state === 'right' || (state === 'cancelled' && q.questionType !== 'DESCRIPTIVE')) right++;
        score += marks ?? 0;
      }
      return { title: s.title, right, total: mine.length, score: round2(score), max: round2(mine.reduce((t: number, q: any) => t + (q.marks ?? 0), 0)) };
    }).filter((s: any) => s.total);

    // Earlier and later attempts of the same person, oldest first.
    const all = await ExamResult.find({ examId: exam._id, userId: attempt.userId, ...(result.setAside ? {} : { setAside: { $ne: true } }) }).sort({ createdAt: 1 }).select('attemptId totalScore');
    const at = all.findIndex((r: any) => same(r.attemptId, attempt._id));
    const best = Math.max(...all.map((r: any) => r.totalScore));
    return {
      ...base, hidden: false, score: result.totalScore, max: result.maxScore, right: result.correctCount, wrong: result.incorrectCount,
      partial: result.partialCount ?? 0, skipped: result.skippedCount, pending: result.pendingEvaluation, seconds: result.timeTakenSeconds, bySection,
      number: at + 1, attempts: all.length, previous: at > 0 ? (all[at - 1] as any).totalScore : null,
      best: all.length > 1 && result.totalScore === best,
      // In private practice the person marks their own written answers.
      endedForLeaving: !!attempt.endedForLeaving,
      canMark: result.pendingEvaluation > 0 && !onlyLooking() && (personal ? own : staff),
      canRetry: personal && own,
      // The right answers wait until nobody can still be taking the exam.
      // Where they stand among everyone who took it, once it is over and every answer is marked.
      standing: !personal && !result.setAside && (staff || (answers && !exam.publishSettings?.hideRank)) ? await standingOf(exam, attempt._id) : null,
      setAside: !!result.setAside,
      answersOpen: answers, answersAt: answers ? null : exam.publishSettings?.endAt ?? null
    };
  }

  static async solutions(attemptId: unknown, userId: Id) {
    const { attempt, exam, visible, answers } = await ExamEngine.forReading(attemptId, userId);
    if (!visible) throw new ApiError(403, 'Results for this exam have not been released yet.');
    if (!answers) throw new ApiError(403, 'The right answers open when the exam is over for everyone.');
    const { sections, questions } = await paperOf(exam._id);
    const responses = await QuestionResponse.find({ attemptId: attempt._id });
    const marked = await QuestionRecord.find({ userId, bookmarked: true, questionId: { $in: questions.map((q: any) => q._id) } }).select('questionId');
    return {
      attemptId: attempt._id, title: exam.title, passages: await passagesOf(questions),
      questions: arrange(exam, attempt._id, questions).map(({ q, keys }) => {
        const r: any = responses.find((x: any) => same(x.questionId, q._id));
        const { state, marks } = outcome(q, r);
        return {
          ...fullQuestion(q, keys), section: (sections.find((s: any) => same(s._id, q.sectionId)) as any)?.title ?? '',
          selected: answerKeys(r?.selectedOption), answer: r?.descriptiveAnswer ?? '', state,
          awarded: marks, feedback: r?.feedback ?? '',
          bookmarked: marked.some((m: any) => same(m.questionId, q._id))
        };
      })
    };
  }

  /** This person's finished attempts: of one exam, or of every exam. */
  static async history(userId: Id, examId?: unknown) {
    const filter: any = { userId, setAside: { $ne: true } };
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

  static async staffExam(examId: unknown, userId: Id) {
    const exam: any = await Exam.findById(oid(examId));
    if (!exam || !(await isStaff(exam, userId))) throw new ApiError(404, 'Exam not found');
    if (exam.visibility === 'institution') await mustBeOpen(exam.institutionId);
    return exam;
  }

  static async submissions(examId: unknown, userId: Id) {
    const exam = await ExamEngine.staffExam(examId, userId);
    if (exam.visibility !== 'institution') throw new ApiError(400, 'This exam is not shared with an institution');
    // Anyone whose time ran out without submitting is closed now, so the lists are complete.
    for (const a of await ExamAttempt.find({ examId: exam._id, submitted: false, scheduledEndTime: { $lte: new Date() } })) await ExamEngine.finish(a);

    const [place, attempts, results, students] = await Promise.all([
      Institution.findById(exam.institutionId).select('name'),
      ExamAttempt.find({ examId: exam._id, ...COUNTS }).populate('userId', 'displayName avatar'),
      ExamResult.find({ examId: exam._id }),
      InstitutionMember.find({ institutionId: exam.institutionId, status: 'Active', role: 'Student' }).populate('userId', 'displayName avatar')
    ]);
    const allowances = await ExamAllowance.find({ examId: exam._id }).lean<any[]>();
    const aside = await ExamAttempt.find({ examId: exam._id, sessionType: 'SET_ASIDE' }).sort({ startTime: -1 }).select('userId').lean<any[]>();
    /** What was allowed this student, and the attempts that no longer count. */
    const about = (u: any) => {
      const a = allowances.find((x) => same(x.userId, u?._id));
      return {
        userId: u?._id ?? null, extraMinutes: a?.extraMinutes ?? 0, until: a?.until > new Date() ? a.until : null,
        earlier: aside.filter((x) => same(x.userId, u?._id)).map((x) => x._id)
      };
    };
    const row = (a: any) => {
      const r: any = results.find((x: any) => same(x.attemptId, a._id));
      return {
        attemptId: a._id, ...about(a.userId), name: a.userId?.displayName ?? 'Deleted account', avatar: a.userId?.avatar, submittedAt: a.endTime,
        score: r?.totalScore ?? 0, max: r?.maxScore ?? exam.totalMarks, pending: r?.pendingEvaluation ?? 0,
        leftScreen: (a.integrityEvents ?? []).length, endedForLeaving: !!a.endedForLeaving
      };
    };
    const submitted = attempts.filter((a: any) => a.submitted).map(row);
    const started = attempts.map((a: any) => String(a.userId?._id));
    return {
      _id: exam._id, title: exam.title, institution: place?.name ?? '', students: students.length,
      ...windowOf(exam), answersOpen: await examOver(exam),
      resultsReleased: resultsOut(exam),
      resultsLater: !resultsOut(exam),
      resultsAt: exam.publishSettings?.resultVisibility === 'SCHEDULED' ? exam.publishSettings.resultsAt ?? null : null,
      toEvaluate: submitted.filter((s) => s.pending > 0), done: submitted.filter((s) => s.pending === 0),
      running: attempts.filter((a: any) => !a.submitted).map((a: any) => ({ ...about(a.userId), name: a.userId?.displayName ?? 'Deleted account', avatar: a.userId?.avatar, endsAt: a.scheduledEndTime })),
      missing: students.filter((m: any) => m.userId && !started.includes(String(m.userId._id)))
        .map((m: any) => ({ ...about(m.userId), name: m.userId.displayName, avatar: m.userId.avatar }))
    };
  }

  /** Lets the students see their marks, when the exam was published with results held back. */
  static async release(examId: unknown, userId: Id) {
    const exam = await ExamEngine.staffExam(examId, userId);
    await ExamResult.updateMany({ examId: exam._id }, { published: true });
    const was = await Exam.findOneAndUpdate({ _id: exam._id, 'publishSettings.resultVisibility': { $ne: 'IMMEDIATE' } }, { 'publishSettings.resultVisibility': 'IMMEDIATE' });
    if (was) await ExamEngine.tellResults(exam);
  }

  /** Nobody can start it from now on. Those taking it keep their time. */
  static async close(examId: unknown, userId: Id) {
    const exam = await ExamEngine.staffExam(examId, userId);
    if (exam.status !== 'published' || exam.visibility !== 'institution') throw new ApiError(400, 'This exam is not shared with an institution');
    const { state } = windowOf(exam);
    if (state === 'upcoming') throw new ApiError(400, 'This exam has not opened yet.');
    if (state === 'open') await Exam.updateOne({ _id: exam._id }, { 'publishSettings.endAt': new Date() });
    return { closed: true };
  }

  /**
   * For one student: extraMinutes (in all; also for an attempt that is running), until (may start until then, even after
   * it closed), again (the attempt they made is set aside, and the next one counts). Staff can still open the one set aside.
   */
  static async allow(examId: unknown, studentId: unknown, userId: Id, body: any) {
    const exam = await ExamEngine.staffExam(examId, userId);
    if (exam.status !== 'published' || exam.visibility !== 'institution') throw new ApiError(400, 'This exam is not shared with an institution');
    const student = oid(studentId, 'Student');
    if ((await membership(exam.institutionId, student))?.role !== 'Student') throw new ApiError(404, 'Student not found');
    const had: any = await ExamAllowance.findOne({ examId: exam._id, userId: student });
    const attempt: any = await ExamAttempt.findOne({ examId: exam._id, userId: student, ...COUNTS });
    const running = !!attempt && !attempt.submitted && attempt.scheduledEndTime > new Date();
    const set: any = {}, did: string[] = [], told: string[] = [];

    if (body.extraMinutes !== undefined) {
      const extra = Math.round(Number(body.extraMinutes));
      if (!(extra >= 0 && extra <= 600)) throw new ApiError(400, 'Extra time can be up to 10 hours');
      const more = extra - (had?.extraMinutes ?? 0);
      if (attempt && !running && body.again !== true && more) throw new ApiError(400, 'They have already finished. Let them take it again instead.');
      if (more) {
        set.extraMinutes = extra;
        did.push(`extra time ${extra} min`);
        if (extra) told.push(`You have ${extra} extra minutes`);
        if (running) {
          const end = new Date(Math.max(Date.now(), attempt.scheduledEndTime.getTime() + more * 60_000));
          await ExamAttempt.updateOne({ _id: attempt._id, submitted: false }, { scheduledEndTime: end });
        }
      }
    }
    if (body.until !== undefined) {
      set.until = body.until ? futureTime(body.until, 'time') : null;
      if (set.until && set.until.getTime() > Date.now() + 30 * 86_400_000) throw new ApiError(400, 'Choose a time within 30 days');
      did.push(set.until ? `may start until ${set.until.toISOString()}` : 'no longer allowed in late');
    }
    if (body.again === true) {
      if (!attempt) throw new ApiError(400, 'They have not taken it yet');
      if (running) throw new ApiError(400, 'They are taking it now');
      const until = set.until ?? had?.until;
      if (windowOf(exam).state === 'closed' && !(until > new Date())) throw new ApiError(400, 'Choose until when they can take it');
      await ExamEngine.finish(attempt);
      await ExamAttempt.updateOne({ _id: attempt._id }, { sessionType: 'SET_ASIDE' });
      await ExamResult.updateOne({ attemptId: attempt._id }, { setAside: true });
      did.push('may take it again');
      told.unshift('You can take it again');
    } else if (set.until && !attempt) told.unshift('You can take it');
    if (!did.length) return { changed: false };
    await ExamAllowance.updateOne({ examId: exam._id, userId: student }, {
      $set: set, $push: { changes: { $each: did.map((what) => ({ by: userId, at: new Date(), what })) } }
    }, { upsert: true });
    if (told.length) {
      const till = set.until && told[0].startsWith('You can')
        ? ` until ${set.until.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}` : '';
      await NotifyService.send([student], {
        kind: 'exam', title: exam.title, body: `${told[0]}${till}.${told[1] ? ` ${told[1]}.` : ''}`, screen: 'instructions', params: { id: String(exam._id) }
      }, userId);
    }
    return { changed: true };
  }

  /** When a running attempt ends, which changes if a teacher gives more time. */
  static async clock(attemptId: unknown, userId: Id) {
    const attempt: any = await ExamEngine.myAttempt(attemptId, userId);
    return { endsAt: attempt.scheduledEndTime, now: new Date(), submitted: attempt.submitted };
  }

  private static async tellResults(exam: any) {
    for (const r of await ExamResult.find({ examId: exam._id, setAside: { $ne: true } }).select('userId attemptId').lean<any[]>()) {
      await NotifyService.send([r.userId], { kind: 'exam', title: `Results are out: ${exam.title}`, screen: 'result', params: { id: String(r.attemptId) } });
    }
  }

  /* ---------- on time, without anyone opening anything ---------- */

  /**
   * Run by the server every half minute: closes and marks attempts whose time is over, finishes marking that a restart
   * cut short, and lets results out at the time set for them. Safe to run twice at once. One failure does not stop the rest.
   */
  static async keepTime() {
    const now = Date.now();
    const each = async (list: any[], work: (x: any) => Promise<unknown>) => {
      for (const x of list) await work(x).catch((e) => console.error('[exams] Could not finish', String(x._id), e));
    };
    await each(await ExamAttempt.find({ submitted: false, scheduledEndTime: { $lt: new Date(now - GRACE_MS) } }).sort({ scheduledEndTime: 1 }).limit(500), ExamEngine.finish);
    await each(await ExamAttempt.find({ toMark: true, updatedAt: { $lt: new Date(now - 60_000) } }).limit(200), ExamEngine.mark);
    await each(await Exam.find({ remarking: true, updatedAt: { $lt: new Date(now - 5 * 60_000) } }).select('_id').limit(5), (e) => ExamEngine.remark(e._id));
    const due = { 'publishSettings.resultVisibility': 'SCHEDULED', 'publishSettings.resultsAt': { $lte: new Date(now) }, status: 'published', resultsTold: { $ne: true } };
    await each(await Exam.find(due).limit(20), async (exam) => {
      if (!(await Exam.findOneAndUpdate({ _id: exam._id, ...due }, { resultsTold: true }))) return;
      await ExamResult.updateMany({ examId: exam._id }, { published: true });
      // After a long stop of the server, old news is not sent.
      if (now - exam.publishSettings.resultsAt.getTime() < 86_400_000) await ExamEngine.tellResults(exam);
    });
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
    if (!personal) await mustBeOpen(exam.institutionId);
    return { attempt, exam };
  }

  static async toEvaluate(attemptId: unknown, userId: Id) {
    const { attempt, exam } = await ExamEngine.forMarking(attemptId, userId);
    const questions = await Question.find({ examId: exam._id, questionType: 'DESCRIPTIVE', cancelled: { $ne: true } }).sort({ order: 1 });
    const responses = await QuestionResponse.find({ attemptId: attempt._id });
    const student = await User.findById(attempt.userId).select('displayName');
    return {
      attemptId: attempt._id, examId: exam._id, title: exam.title, name: student?.displayName ?? 'Deleted account',
      own: same(attempt.userId, userId), passages: await passagesOf(questions),
      answers: (questions as any[]).map((q) => {
        const r: any = responses.find((x: any) => same(x.questionId, q._id));
        return {
          questionId: q._id, text: q.questionText, image: pictureOut(q.image), passageId: q.passageId ?? null, max: q.marks ?? 0, modelAnswer: q.modelAnswer ?? '',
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
