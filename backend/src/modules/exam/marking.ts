import crypto from 'crypto';

/*
 * What an answer is worth, and the order in which one student sees an exam. Nothing here touches the database.
 *
 * How a right answer is stored (`correctAnswer`):
 *   options   the letters, in order: "B" or "A,C"
 *   NUMERIC   one number, "9.8", or the two ends of a range, "9.7,9.9"
 */

/** Option letters. A question has 2 to 8 options. */
export const KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;
export const answerKeys = (stored?: string) => (stored ? stored.split(',').filter(Boolean) : []);
export const optionKeys = (q: any) => KEYS.filter((k) => q.options?.[k] || q.optionImages?.[k]);

/** A number as a person types it: "9.80", "+5", "−3", "1,200", "९.८". Null when it is none. Kept as text, so nothing is lost. */
export const readNumber = (value: unknown): string | null => {
  const typed = String(value ?? '').trim().replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).replace(/[−–]/g, '-').replace(/,/g, '');
  if (typed.length > 20 || !/^[+-]?(\d+\.?\d*|\.\d+)$/.test(typed)) return null;
  const n = Number(typed);
  return Number.isFinite(n) ? String(n === 0 ? 0 : n) : null;
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const asMany = (q: any, picked: string) => {
  const right = answerKeys(q.correctAnswer), mine = answerKeys(picked);
  return mine.length && mine.length < right.length && mine.every((k) => right.includes(k)) ? mine.length / right.length : 0;
};

/** Is this exactly the right answer? */
export const isRight = (q: any, picked?: string | null): boolean => {
  if (!picked || !q.correctAnswer) return false;
  // Some official keys accept a second answer.
  if (q.alsoAccepted?.some((also: string) => isRight({ questionType: q.questionType, correctAnswer: also }, picked))) return true;
  if (q.questionType !== 'NUMERIC') return picked === q.correctAnswer;
  const [from, to = from] = answerKeys(q.correctAnswer).map(Number);
  // A hair of room, for numbers a computer cannot hold exactly.
  const room = 1e-9 * Math.max(1, Math.abs(from), Math.abs(to));
  return Number(picked) >= from - room && Number(picked) <= to + room;
};

export type State = 'right' | 'wrong' | 'partial' | 'skipped' | 'pending' | 'marked' | 'cancelled' | 'unkeyed';
/**
 * How one question went in one attempt. A cancelled question gives everyone its full marks, answered or not. In a past
 * paper it can be taken out instead (`dropped`), and a question can have no official answer (`unkeyed`).
 */
export const outcome = (q: any, r: any): { state: State; marks: number | null } => {
  if (q.dropped) return { state: 'cancelled', marks: 0 };
  if (q.cancelled) return { state: 'cancelled', marks: q.marks ?? 0 };
  if (q.questionType === 'DESCRIPTIVE') {
    if (!r?.descriptiveAnswer?.trim()) return { state: 'skipped', marks: 0 };
    return r.marksAwarded === undefined || r.marksAwarded === null ? { state: 'pending', marks: null } : { state: 'marked', marks: r.marksAwarded };
  }
  if (!q.correctAnswer) return { state: 'unkeyed', marks: 0 };
  if (!r?.selectedOption) return { state: 'skipped', marks: 0 };
  if (isRight(q, r.selectedOption)) return { state: 'right', marks: q.marks ?? 0 };
  // Some of the right options and no wrong one: that share of the marks, where the teacher allows it.
  const share = q.partial && q.questionType === 'MULTIPLE_CORRECT' ? asMany(q, r.selectedOption) : 0;
  return share ? { state: 'partial', marks: round2((q.marks ?? 0) * share) } : { state: 'wrong', marks: -(q.negativeMarks ?? 0) };
};

/* ---------- a different order for each student ---------- */

/** The same list in an order that depends only on `seed`, so the same attempt always gets the same one. */
const mix = <T>(list: T[], seed: string) =>
  list.map((x, i) => ({ x, at: crypto.createHash('sha256').update(`${seed}:${i}`).digest('hex') })).sort((a, b) => (a.at < b.at ? -1 : 1)).map(({ x }) => x);

// "All of the above" means nothing in another place, and "Both A and B" means something else.
const STAYS = /\b(above|these|none|neither|all of)\b|इनमें|उपरोक्त|उपर्युक्त/i;
const NAMES_LETTERS = /(^|[\s(])(both|only|options?)\s*\(?[a-h1-4]\)?\b|\(?\b[a-h]\)?\s*(,|and|&|or|और|तथा|एवं)\s*\(?[a-h]\b\)?/i;
const optionOrder = (q: any, seed: string) => {
  const keys = optionKeys(q);
  const texts = keys.map((k) => String(q.options?.[k] ?? ''));
  if (texts.some((t) => NAMES_LETTERS.test(t))) return keys;
  const moving = keys.filter((_, i) => !STAYS.test(texts[i]));
  const mixed = mix(moving, seed);
  return keys.map((k) => (moving.includes(k) ? mixed.shift()! : k));
};

/**
 * The questions as this attempt has them: the order within each section, with the questions of one passage kept
 * together, and the order of the options. `keys` are the options' own letters in the order shown; what a student
 * sees as (a) is simply the first of them.
 */
export const arrange = (exam: any, attemptId: unknown, questions: any[]): { q: any; keys: string[] }[] => {
  const { questionOrder, optionOrder: options } = exam?.randomization ?? {};
  const seed = String(attemptId);
  let list = questions;
  if (questionOrder === 'random') {
    const sections = [...new Set(questions.map((q) => String(q.sectionId)))];
    list = sections.flatMap((s) => {
      const groups: any[][] = [];
      for (const q of questions.filter((x) => String(x.sectionId) === s)) {
        const same = q.passageId && groups.find((g) => String(g[0].passageId) === String(q.passageId));
        if (same) same.push(q);
        else groups.push([q]);
      }
      return mix(groups, `${seed}:${s}`).flat();
    });
  }
  return list.map((q) => ({ q, keys: options === 'random' ? optionOrder(q, `${seed}:${q._id}`) : optionKeys(q) }));
};
