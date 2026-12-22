import mongoose from 'mongoose';
import Exam from '../exam/models/Exam';
import Passage from '../exam/models/Passage';
import Question from '../exam/models/Question';
import Section from '../exam/models/Section';
import User from '../../models/User';
import ApiError from '../../utils/ApiError';
import { answerKeys, optionKeys, outcome, readNumber } from '../exam/marking';
import { fullQuestion, paperQuestion, passagesOut, round2, same, text } from '../exam/services/exam-engine.service';
import LibraryAttempt from './models/LibraryAttempt';
import LibraryItem from './models/LibraryItem';
import { catalogue, entryOf, type LibraryPaper, paperById } from './papers';

/**
 * Past papers: the list, adding one, and taking it.
 *
 * A paper is the same for everyone and nobody can change it. Adding one keeps a link (LibraryItem); someone who wants
 * to change a paper gets an exam of their own made from it (`copy`), which no one else ever sees.
 * The answers sent to the app have the same shapes as the exam engine's, so the same screens show them.
 */

type Id = mongoose.Types.ObjectId | string;
const GRACE_MS = 5000;

/** Names of papers and attempts, which are never the ids of the database: "gate-cse-2026-set-1", "lib-65f…". */
export const isPaper = (id: unknown) => /^[a-z0-9]+(-[a-z0-9]+)+$/.test(String(id));
export const isLibraryAttempt = (id: unknown) => /^lib-[0-9a-f]{24}$/.test(String(id));
/** "gate-cse-2026-set-1.17" → the paper and the place of the question in it. */
export const placeOf = (questionId: unknown) => {
  const m = String(questionId).match(/^([a-z0-9]+(?:-[a-z0-9]+)+)\.(\d{1,3})$/);
  return m ? { paperId: m[1], at: Number(m[2]) } : null;
};
const nameOf = (attempt: any) => `lib-${attempt._id}`;

const EXAMS: Record<string, string> = { GATE: 'GATE', UPSC: 'UPSC Civil Services' };
const BRANCHES: Record<string, string> = {
  CSE: 'Computer Science', DA: 'Data Science and AI', EC: 'Electronics and Communication', EE: 'Electrical', ME: 'Mechanical', CE: 'Civil',
  'PRELIMS-GS1': 'Prelims GS 1', 'PRELIMS-CSAT': 'Prelims CSAT', 'MAINS-ESSAY': 'Mains Essay', 'MAINS-GS1': 'Mains GS 1', 'MAINS-GS2': 'Mains GS 2',
  'MAINS-GS3': 'Mains GS 3', 'MAINS-GS4': 'Mains GS 4', 'MAINS-ENGLISH': 'Mains English', 'MAINS-HINDI': 'Mains Hindi'
};
/** In the list UPSC's papers stand under Prelims and Mains, and need not say so again. */
const inList = (branch: string) => {
  const [, group, rest] = branch.match(/^(PRELIMS|MAINS)-(.+)$/) ?? [];
  if (!group) return { group: '', name: BRANCHES[branch] ?? branch };
  const name = (BRANCHES[branch] ?? rest).replace(/^(Prelims|Mains) /, '').replace(/^GS /, 'General Studies ');
  return { group: group === 'PRELIMS' ? 'Prelims' : 'Mains', name };
};
const ORDER = Object.keys(BRANCHES);
const place = (branch: string) => (ORDER.includes(branch) ? ORDER.indexOf(branch) : ORDER.length);

/** "GATE 2025 Set 2 · Computer Science": the official titles are so long that a phone cuts off which set it is. */
const shortName = (e: { exam: string; branch: string; year: number; set?: number | null }) =>
  `${e.exam} ${e.year}${e.set ? ` Set ${e.set}` : ''} · ${BRANCHES[e.branch] ?? e.branch}`;

/** Can a question be right or wrong? Not a written one, one without an official answer, or one taken out. */
const counted = (q: any) => q.questionType !== 'DESCRIPTIVE' && !q.cancelled && !!q.correctAnswer;
/** What an answer stored in an attempt is called elsewhere. */
const responseOf = (a: any) => (a ? { selectedOption: a.a ?? '', descriptiveAnswer: a.t ?? '', marksAwarded: a.m, feedback: a.n ?? '' } : undefined);

/** The marks of an attempt. Where only some questions of a section are asked for, the best of them count. */
export const marksOf = (paper: LibraryPaper, answers: Record<string, any>) => {
  const total = { right: 0, wrong: 0, partial: 0, skipped: 0, pending: 0, unkeyed: 0 };
  const sections = paper.sections.map((s) => {
    const inside = paper.questions.filter((q) => q.sectionId === s._id).map((q) => ({ q, ...outcome(q, responseOf(answers[q.at])) }));
    let right = 0;
    for (const { q, state } of inside) {
      if (state === 'right' || (state === 'cancelled' && !q.dropped)) right++;
      else if (state === 'wrong') total.wrong++;
      else if (state === 'partial') total.partial++;
      else if (state === 'pending') total.pending++;
      else if (state === 'unkeyed') total.unkeyed++;
    }
    total.right += right;
    const count = s.attempt ?? inside.length;
    const skipped = inside.filter((x) => x.state === 'skipped').length;
    total.skipped += s.attempt ? Math.max(0, s.attempt - (inside.length - skipped)) : skipped;
    const sum = (list: number[]) => round2((s.attempt ? list.sort((a, b) => b - a).slice(0, count) : list).reduce((n, m) => n + m, 0));
    return {
      title: s.title, right, total: count, score: sum(inside.map((x) => x.marks ?? 0)),
      max: sum(inside.map(({ q, state }) => (q.dropped || state === 'unkeyed' ? 0 : q.marks ?? 0)))
    };
  });
  return {
    ...total, sections,
    score: round2(sections.reduce((n, s) => n + s.score, 0)), max: round2(sections.reduce((n, s) => n + s.max, 0))
  };
};

const added = async (userId: Id, paperId: string) => {
  const item: any = await LibraryItem.findOne({ userId, paperId }).select('_id');
  if (!item) throw new ApiError(404, 'Exam not found');
  return item;
};

export class Library {
  /** Every paper there is, by exam and part, the newest first, and which ones this person has. */
  static async list(userId: Id) {
    const [entries, mine] = await Promise.all([catalogue(), LibraryItem.find({ userId }).distinct('paperId')]);
    const exams = [...new Set(entries.map((e) => e.exam))];
    return exams.map((exam) => ({
      _id: exam, name: EXAMS[exam] ?? exam,
      parts: [...new Set(entries.filter((e) => e.exam === exam).map((e) => e.branch))].sort((a, b) => place(a) - place(b) || a.localeCompare(b)).map((branch) => ({
        _id: branch, ...inList(branch),
        papers: entries.filter((e) => e.exam === exam && e.branch === branch).sort((a, b) => b.year - a.year || (a.set ?? 0) - (b.set ?? 0)).map((e) => ({
          _id: e.id, title: e.title, year: e.year, set: e.set, questions: e.questions, marks: e.marks, durationMinutes: e.minutes, answers: e.answers, added: mine.includes(e.id)
        }))
      }))
    }));
  }

  static async add(userId: Id, paperId: string) {
    const entry = await entryOf(paperId);
    await LibraryItem.updateOne({ userId, paperId: entry.id }, { $setOnInsert: { createdAt: new Date() } }, { upsert: true, timestamps: false });
    return { _id: entry.id };
  }

  /** Takes a paper off the person's list, with their attempts at it and what practice remembers of it. */
  static async remove(userId: Id, paperId: string) {
    await LibraryAttempt.deleteMany({ userId, paperId });
    await LibraryItem.deleteOne({ userId, paperId });
  }

  static async forget(userId: Id) {
    await LibraryAttempt.deleteMany({ userId });
    await LibraryItem.deleteMany({ userId });
  }

  /** The person's papers, in the shape of `ExamEngine.mine`. */
  static async mine(userId: Id) {
    const items = await LibraryItem.find({ userId }).sort({ createdAt: -1 }).select('paperId').lean<any[]>();
    if (!items.length) return [];
    // Their own exams are in the same list, and are shown even when the papers cannot be reached.
    const entries = await catalogue().catch(() => []);
    await Library.settle(userId);
    const done = await LibraryAttempt.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(String(userId)), submitted: true, result: { $exists: true } } }, { $sort: { startTime: 1 } },
      { $group: { _id: '$paperId', n: { $sum: 1 }, best: { $max: '$result.score' }, latest: { $last: '$result.score' }, max: { $last: '$result.max' } } }
    ]);
    const running = await LibraryAttempt.find({ userId, submitted: false }).select('paperId').lean<any[]>();
    return items.map(({ paperId }) => {
      const e = entries.find((x) => x.id === paperId);
      const mine = done.find((d: any) => d._id === paperId);
      const on = running.find((r) => r.paperId === paperId);
      return {
        _id: paperId, title: e ? shortName(e) : paperId, status: 'published', library: true, questions: e?.questions ?? 0, marks: mine?.max || e?.marks || 0,
        durationMinutes: e?.minutes ?? 0, shared: false, removed: false, startAt: null, endAt: null, state: 'open', answers: e?.answers ?? '',
        attempts: mine?.n ?? 0, best: mine?.best ?? null, latest: mine?.latest ?? null, inProgress: on ? nameOf(on) : null
      };
    });
  }

  /** An exam of the person's own made from a paper, to change as they like. */
  static async copy(userId: Id, paperId: string) {
    const paper = await paperById(paperId);
    const exam = await Exam.create({
      title: paper.title.slice(0, 150), ownerId: userId, status: 'draft', visibility: 'private', examCategory: 'PERSONAL', durationMinutes: paper.minutes,
      instructions: paper.instructions,
      totalQuestions: paper.questions.length, totalMarks: round2(paper.questions.reduce((n, q) => n + q.marks, 0))
    });
    const passages = new Map<string, Id>();
    for (const p of paper.passages) passages.set(p._id, (await Passage.create({ examId: exam._id, text: p.text, image: p.image }))._id);
    for (const [order, s] of paper.sections.entries()) {
      const section = await Section.create({ examId: exam._id, title: s.title, order });
      await Question.insertMany(paper.questions.filter((q) => q.sectionId === s._id).map((q, i) => ({
        examId: exam._id, sectionId: section._id, order: i, status: 'draft', questionType: q.questionType, questionText: q.questionText, options: q.options,
        image: q.image, optionImages: q.optionImages, passageId: passages.get(q.passageId), correctAnswer: q.correctAnswer || undefined, alsoAccepted: q.alsoAccepted,
        marks: q.marks, negativeMarks: q.negativeMarks, wordLimit: q.wordLimit, evaluationType: q.questionType === 'DESCRIPTIVE' ? 'MANUAL' : 'AUTO', subject: q.subject, topic: q.topic
      })));
    }
    return { _id: exam._id };
  }

  /* ---------- taking it ---------- */

  static async summary(paperId: string, userId: Id) {
    const paper = await paperById(paperId);
    const mine = !!(await LibraryItem.exists({ userId, paperId }));
    await Library.settle(userId, paperId);
    const running: any = await LibraryAttempt.findOne({ userId, paperId, submitted: false }).select('_id');
    const objective = paper.questions.filter((q) => q.questionType !== 'DESCRIPTIVE');
    const uniform = (pick: (q: any) => number) => (objective.length && objective.every((q) => pick(q) === pick(objective[0])) ? pick(objective[0]) : null);
    return {
      _id: paper.id, title: paper.title, instructions: paper.instructions, library: true, canShare: true, added: mine, questions: paper.questions.length, marks: paper.marks, durationMinutes: paper.minutes, extraMinutes: 0,
      personal: true, owner: false, staff: false, startAt: null, endAt: null, state: 'open',
      marksEach: uniform((q) => q.marks), negativeEach: uniform((q) => q.negativeMarks), written: paper.questions.length - objective.length,
      // Questions with options or a number, for which no official answer was ever published.
      unkeyed: objective.filter((q) => !q.correctAnswer && !q.cancelled).length, provisional: paper.answers === 'provisional',
      rubric: paper.sections.filter((s) => s.instructions).map((s) => ({ title: s.title, text: s.instructions })).filter((s, i, all) => all.findIndex((x) => x.text === s.text) === i),
      fixedClock: false, leaveLimit: 0, resultsLater: false, resultsAt: null,
      attemptId: running ? nameOf(running) : null, done: await LibraryAttempt.countDocuments({ userId, paperId, submitted: true }), blocked: ''
    };
  }

  static async start(paperId: string, userId: Id) {
    const paper = await paperById(paperId);
    await added(userId, paperId);
    await Library.settle(userId, paperId);
    const running = () => LibraryAttempt.findOne({ userId, paperId, submitted: false }).select('_id');
    const had = await running();
    if (had) return { attemptId: nameOf(had) };
    const now = Date.now();
    try {
      const made = await LibraryAttempt.create({ userId, paperId, startTime: new Date(now), scheduledEndTime: new Date(now + paper.minutes * 60_000) });
      return { attemptId: nameOf(made) };
    } catch (e: any) {
      const first = e?.code === 11000 ? await running() : null;
      if (!first) throw e;
      return { attemptId: nameOf(first) };
    }
  }

  private static async myAttempt(attemptId: unknown, userId: Id) {
    const attempt: any = isLibraryAttempt(attemptId) ? await LibraryAttempt.findOne({ _id: String(attemptId).slice(4), userId }).lean() : null;
    if (!attempt) throw new ApiError(404, 'Attempt not found');
    if (!attempt.submitted && attempt.scheduledEndTime.getTime() + GRACE_MS < Date.now()) return Library.finish(attempt);
    return attempt;
  }

  static async paper(attemptId: unknown, userId: Id) {
    const attempt = await Library.myAttempt(attemptId, userId);
    if (attempt.submitted) return { _id: nameOf(attempt), submitted: true };
    const paper = await paperById(attempt.paperId);
    return {
      _id: nameOf(attempt), submitted: false, title: shortName(paper), endsAt: attempt.scheduledEndTime, now: new Date(), watched: false, left: 0, leaveLimit: 0,
      sections: paper.sections.map((s) => ({ _id: s._id, title: s.title, attempt: s.attempt })),
      passages: passagesOut(paper.passages),
      questions: paper.questions.map((q) => paperQuestion(q)),
      answers: Object.entries<any>(attempt.answers ?? {}).flatMap(([at, a]) => (paper.questions[Number(at)] ? [{
        questionId: paper.questions[Number(at)]._id, selected: a.t ? [] : answerKeys(a.a), text: a.t ?? '', flagged: !!a.f, rev: a.r ?? 0
      }] : []))
    };
  }

  static async clock(attemptId: unknown, userId: Id) {
    const attempt = await Library.myAttempt(attemptId, userId);
    return { endsAt: attempt.scheduledEndTime, now: new Date(), submitted: attempt.submitted };
  }

  static async saveAnswer(attemptId: unknown, questionId: unknown, userId: Id, body: any) {
    const attempt = await Library.myAttempt(attemptId, userId);
    if (attempt.submitted) throw new ApiError(409, 'This exam has been submitted.');
    const at = placeOf(questionId);
    const q = at?.paperId === attempt.paperId ? (await paperById(attempt.paperId)).questions[at!.at] : null;
    if (!q) throw new ApiError(404, 'Question not found');
    const answer: any = {};
    if (body.flagged) answer.f = true;
    if (q.questionType === 'DESCRIPTIVE') {
      const t = String(body.text ?? '').slice(0, 20000);
      if (t) answer.t = t;
    } else if (q.questionType === 'NUMERIC') {
      const t = String(body.text ?? '').slice(0, 30), number = readNumber(t);
      if (t) answer.t = t;
      if (number !== null) answer.a = number;
    } else {
      const allowed = optionKeys(q) as string[];
      const picked = [...new Set<string>((Array.isArray(body.selected) ? body.selected : []).map(String))].filter((k) => allowed.includes(k)).sort();
      if (q.questionType === 'SINGLE_CORRECT' && picked.length > 1) throw new ApiError(400, 'Choose one option');
      if (picked.length) answer.a = picked.join(',');
    }
    const where: any = { _id: attempt._id, submitted: false };
    const rev = Number(body.rev);
    if (Number.isFinite(rev) && rev > 0) {
      // A slow request can arrive after the one that replaced it. Only a newer answer replaces what is stored.
      answer.r = rev;
      where.$or = [{ [`answers.${q.at}.r`]: { $exists: false } }, { [`answers.${q.at}.r`]: { $lt: rev } }];
    }
    const saved = await LibraryAttempt.updateOne(where, { $set: { [`answers.${q.at}`]: answer } });
    if (!saved.matchedCount && !(await LibraryAttempt.exists({ _id: attempt._id, submitted: false }))) throw new ApiError(409, 'This exam has been submitted.');
    return { saved: true };
  }

  static async submit(attemptId: unknown, userId: Id) {
    const attempt = await Library.myAttempt(attemptId, userId);
    if (!attempt.submitted) await Library.finish(attempt);
    return { attemptId: nameOf(attempt) };
  }

  /** Closes an attempt and marks it. Nothing can be saved in it afterwards, so it is safe to do twice. */
  private static async finish(attempt: any) {
    const end = new Date(Math.min(Date.now(), attempt.scheduledEndTime.getTime()));
    await LibraryAttempt.updateOne({ _id: attempt._id, submitted: false }, { submitted: true, endTime: end });
    const closed: any = await LibraryAttempt.findById(attempt._id).lean();
    if (!closed) throw new ApiError(404, 'Attempt not found');
    // Closed is closed, also when the paper cannot be reached now: it is then marked when it is next looked at.
    return Library.mark(closed).catch((e) => {
      console.error('[library] Not marked yet:', String(closed._id), e?.message);
      return closed;
    });
  }

  /** Marks a closed attempt, and counts it for revision and progress once. */
  private static async mark(attempt: any) {
    const paper = await paperById(attempt.paperId);
    // Empty answers and their times are not needed any more.
    const answers = Object.fromEntries(Object.entries<any>(attempt.answers ?? {}).flatMap(([at, { r: _r, f: _f, ...a }]) => (a.a || a.t?.trim() ? [[at, a]] : [])));
    const { sections: _s, ...sum } = marksOf(paper, answers);
    const result = { ...sum, seconds: Math.max(0, Math.round((attempt.endTime.getTime() - attempt.startTime.getTime()) / 1000)), v: paper.hash };
    await LibraryAttempt.updateOne({ _id: attempt._id }, { $set: { answers, result } });
    if (!attempt.noted) {
      const mine = await LibraryAttempt.updateOne({ _id: attempt._id, noted: { $ne: true } }, { noted: true });
      if (mine.modifiedCount) await Library.note(attempt.userId, paper.questions.filter(counted).map((question) => ({ question, picked: answers[question.at]?.a ?? '' })), attempt.endTime);
    }
    return { ...attempt, answers, result, noted: true };
  }

  /** Closes attempts whose time is over, and marks what is not marked yet. */
  static async settle(userId: Id, paperId?: string) {
    const open = await LibraryAttempt.find({
      userId, ...(paperId ? { paperId } : {}),
      $or: [{ submitted: false, scheduledEndTime: { $lt: new Date(Date.now() - GRACE_MS) } }, { submitted: true, result: { $exists: false } }]
    }).sort({ startTime: 1 }).limit(50).lean<any[]>();
    for (const a of open) await Library.finish(a);
  }

  /* ---------- results ---------- */

  private static async forReading(attemptId: unknown, userId: Id) {
    let attempt = await Library.myAttempt(attemptId, userId);
    if (!attempt.submitted) throw new ApiError(400, 'This exam is still being taken.');
    const paper = await paperById(attempt.paperId);
    // Not marked yet, or an answer of the paper has been corrected since.
    if (attempt.result?.v !== paper.hash) attempt = await Library.mark(attempt);
    return { attempt, paper };
  }

  static async result(attemptId: unknown, userId: Id) {
    const { attempt, paper } = await Library.forReading(attemptId, userId);
    const r = attempt.result;
    const all = await LibraryAttempt.find({ userId, paperId: paper.id, submitted: true, result: { $exists: true } }).sort({ startTime: 1 }).select('result.score').lean<any[]>();
    const at = all.findIndex((x) => same(x._id, attempt._id));
    return {
      attemptId: nameOf(attempt), examId: paper.id, title: shortName(paper), personal: true, library: true, hidden: false,
      score: r.score, max: r.max, right: r.right, wrong: r.wrong, partial: r.partial, skipped: r.skipped, pending: r.pending, unkeyed: r.unkeyed, seconds: r.seconds,
      bySection: marksOf(paper, attempt.answers).sections, number: at + 1, attempts: all.length, previous: at > 0 ? all[at - 1].result.score : null,
      best: all.length > 1 && r.max > 0 && r.score === Math.max(...all.map((x) => x.result.score)),
      endedForLeaving: false, canMark: r.pending > 0, canRetry: true, standing: null, setAside: false, answersOpen: true, answersAt: null
    };
  }

  static async solutions(attemptId: unknown, userId: Id) {
    const { attempt, paper } = await Library.forReading(attemptId, userId);
    const item: any = await LibraryItem.findOne({ userId, paperId: paper.id }).lean();
    return {
      attemptId: nameOf(attempt), title: shortName(paper), passages: passagesOut(paper.passages),
      questions: paper.questions.map((q) => {
        const r = responseOf(attempt.answers[q.at]);
        const { state, marks } = outcome(q, r);
        return {
          ...fullQuestion(q), section: paper.sections.find((s) => s._id === q.sectionId)?.title ?? '', selected: answerKeys(r?.selectedOption),
          answer: q.questionType === 'DESCRIPTIVE' ? r?.descriptiveAnswer ?? '' : '', state, awarded: state === 'unkeyed' || q.dropped ? null : marks, feedback: r?.feedback ?? '',
          bookmarked: !!item?.records?.[q.at]?.b
        };
      })
    };
  }

  /** Finished attempts, the latest first: of one paper, or of all. In the shape of `ExamEngine.history`. */
  static async history(userId: Id, paperId?: string) {
    await Library.settle(userId, paperId);
    const entries = await catalogue().catch((e) => {
      if (paperId) throw e;
      return [];
    });
    const title = (id: string) => {
      const e = entries.find((x) => x.id === id);
      return e ? shortName(e) : id;
    };
    const all = await LibraryAttempt.find({ userId, ...(paperId ? { paperId } : {}), submitted: true, result: { $exists: true } }).sort({ startTime: -1 }).limit(200).select('-answers').lean<any[]>();
    const best = Math.max(...all.map((a) => a.result.score));
    return {
      title: paperId ? title(paperId) : '',
      attempts: all.map((a, i) => ({
        attemptId: nameOf(a), examId: a.paperId, title: title(a.paperId), number: all.slice(i).filter((x) => x.paperId === a.paperId).length, at: a.endTime, hidden: false,
        score: a.result.score, max: a.result.max, right: a.result.right, seconds: a.result.seconds, pending: a.result.pending, best: !!paperId && a.result.max > 0 && a.result.score === best
      }))
    };
  }

  /* ---------- the person marks their own written answers ---------- */

  static async toEvaluate(attemptId: unknown, userId: Id) {
    const { attempt, paper } = await Library.forReading(attemptId, userId);
    const person = await User.findById(userId).select('displayName');
    return {
      attemptId: nameOf(attempt), examId: paper.id, title: shortName(paper), name: person?.displayName ?? '', own: true, passages: passagesOut(paper.passages),
      answers: paper.questions.filter((q) => q.questionType === 'DESCRIPTIVE' && attempt.answers[q.at]?.t).map((q) => {
        const shown = paperQuestion(q), a = attempt.answers[q.at];
        return { questionId: q._id, text: shown.text, image: shown.image, passageId: q.passageId ?? null, max: q.marks, modelAnswer: '', answer: a.t, awarded: a.m ?? null, feedback: a.n ?? '' };
      })
    };
  }

  static async evaluate(attemptId: unknown, questionId: unknown, userId: Id, body: any) {
    const { attempt, paper } = await Library.forReading(attemptId, userId);
    const at = placeOf(questionId);
    const q = at?.paperId === paper.id ? paper.questions[at.at] : null;
    if (q?.questionType !== 'DESCRIPTIVE') throw new ApiError(404, 'Question not found');
    if (!attempt.answers[q.at]?.t) throw new ApiError(400, 'There is no answer to mark');
    const marks = Number(body.marks);
    if (!(marks >= 0 && marks <= q.marks)) throw new ApiError(400, `Marks must be between 0 and ${q.marks}`);
    const note = text(body.feedback, 2000);
    const now: any = await LibraryAttempt.findOneAndUpdate({ _id: attempt._id }, {
      $set: { [`answers.${q.at}.m`]: round2(marks), ...(note ? { [`answers.${q.at}.n`]: note } : {}) }, ...(note ? {} : { $unset: { [`answers.${q.at}.n`]: 1 } })
    }, { new: true }).lean();
    if (now) await Library.mark(now);
    return { saved: true };
  }

  /* ---------- practice and revision (used by the learning service) ---------- */

  /** The questions of the papers this person has added, each with what they know of it, in the shape of a QuestionRecord. */
  static async pool(userId: Id) {
    const items = await LibraryItem.find({ userId }).select('paperId').lean<any[]>();
    if (!items.length) return [];
    await Library.settle(userId);
    const now = await LibraryItem.find({ userId }).lean<any[]>();
    const lists = await Promise.all(now.map(async (item) => {
      // Their own exams can be practised while the papers cannot be reached.
      const paper = await paperById(item.paperId).catch(() => null);
      return (paper?.questions ?? []).filter(counted).map((q) => ({ q, r: recordOut(item.records?.[q.at]) }));
    }));
    return lists.flat();
  }

  static async question(userId: Id, questionId: unknown) {
    const at = placeOf(questionId);
    const q = at && (await LibraryItem.exists({ userId, paperId: at.paperId })) ? (await paperById(at.paperId)).questions[at.at] : null;
    if (!q || !counted(q)) throw new ApiError(404, 'Question not found');
    return q;
  }

  static async bookmark(userId: Id, q: any, on: boolean) {
    const at = `records.${q.at}.b`;
    await LibraryItem.updateOne({ userId, paperId: q.lib }, on ? { $set: { [at]: new Date() } } : { $unset: { [at]: 1 } });
  }

  /** Counts answers into the records. All are of one paper. */
  static async note(userId: Id, answers: { question: any; picked: string }[], at: Date) {
    if (!answers.length) return;
    const { after, stateOf } = await import('../exam/services/learning.service');
    const paperId = answers[0].question.lib;
    const item: any = await LibraryItem.findOne({ userId, paperId }).lean();
    if (!item) return;
    const set: any = {};
    for (const { question: q, picked } of answers) {
      const had = item.records?.[q.at];
      const n = after(recordOut(had), stateOf(q, picked), picked, at);
      set[`records.${q.at}`] = {
        ...(n.right ? { r: n.right } : {}), ...(n.wrong ? { w: n.wrong } : {}), ...(n.streak ? { s: n.streak } : {}), ...(n.dueAt ? { d: n.dueAt } : {}),
        l: n.lastState, ...(picked ? { p: picked } : {}), a: at, ...(had?.b ? { b: had.b } : {})
      };
    }
    await LibraryItem.updateOne({ _id: item._id }, { $set: set });
  }

  /** The passages of these questions. */
  static async passages(questions: any[]) {
    const ids = new Set(questions.map((q) => q.passageId).filter(Boolean));
    const papers = await Promise.all([...new Set(questions.filter((q) => q.passageId).map((q) => q.lib as string))].map(paperById));
    return passagesOut(papers.flatMap((p) => p.passages).filter((p) => ids.has(p._id)));
  }

  static async counts(userId: Id) {
    const papers = await LibraryAttempt.find({ userId, submitted: true }).select('paperId').lean<any[]>();
    return { attempts: papers.length, exams: new Set(papers.map((p) => p.paperId)).size };
  }
}

const recordOut = (r: any) =>
  r ? { right: r.r ?? 0, wrong: r.w ?? 0, streak: r.s ?? 0, dueAt: r.d ?? null, lastState: r.l, lastPicked: r.p ?? '', lastAt: r.a, bookmarked: !!r.b, updatedAt: r.b } : undefined;
