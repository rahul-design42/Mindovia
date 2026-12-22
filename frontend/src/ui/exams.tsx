import { router, type Href } from 'expo-router';

import { R, type ScreenKey } from './routes';

/* Shapes the exam screens get from /api/exams, and the words they share. */

export type QuestionType = 'SINGLE_CORRECT' | 'MULTIPLE_CORRECT' | 'NUMERIC' | 'DESCRIPTIVE';
/** A picture: its link, which ends after an hour or two, and a name for it that stays. */
export type Pic = { url: string; key: string };
/** `key` is how the server knows the option. What a person sees as (a) is the first option shown: students may each have their own order. */
export type Choice = { key: string; text: string; image: Pic | null };
export type Passage = { _id: string; text: string; image: Pic | null };
export type PaperQuestion = {
  _id: string;
  sectionId: string;
  type: QuestionType;
  text: string;
  image: Pic | null;
  passageId: string | null;
  options: Choice[];
  marks: number;
  negativeMarks: number;
  /** Several right answers: choosing some of them gives part of the marks. */
  partial: boolean;
  /** The number printed in a past paper: "7", "2 (a)". Null in other exams, which count from 1 in every section. */
  label: string | null;
  /** How many words a written answer should have. */
  wordLimit: number | null;
};
/** `correct`: the right options, or for a number the number itself, or both ends of a range. */
export type FullQuestion = PaperQuestion & { correct: string[]; also: string[][]; explanation: string; modelAnswer: string; subject: string; topic: string; doubts: string[]; cancelled: boolean; dropped: boolean; corrected: boolean };
export type SectionName = { _id: string; title: string };

export type ExamForEditing = {
  _id: string;
  title: string;
  description?: string;
  instructions?: string[];
  language?: string;
  durationMinutes: number;
  status: 'draft' | 'published';
  totalQuestions: number;
  totalMarks: number;
  attempts: number;
  sections: SectionName[];
  questions: FullQuestion[];
  passages: Passage[];
  /** Subjects and topics the owner has used before. */
  tags: { subject: string; topics: string[] }[];
};

/** What the server was unsure of when it read a question from a PDF. */
const DOUBTS: Record<string, string> = {
  options: 'Check the options',
  figure: 'Needs its figure',
  number: 'A question before this one may be missing',
  characters: 'Some of the text could not be read',
  passage: 'Check the passage',
};
export const doubtText = (q: FullQuestion) => q.doubts.flatMap((d) => DOUBTS[d] ?? []);
export const noAnswer = (q: FullQuestion) => q.type !== 'DESCRIPTIVE' && !q.correct.length;
export const toCheck = (q: FullQuestion) => noAnswer(q) || q.doubts.length > 0;

export const TYPE_NAMES = ['Single', 'Multiple', 'Number', 'Written'];
export const TYPES: QuestionType[] = ['SINGLE_CORRECT', 'MULTIPLE_CORRECT', 'NUMERIC', 'DESCRIPTIVE'];

/** 120 → "2 h", 45 → "45 min", 90 → "1 h 30 min". */
export const minutes = (m: number) => {
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return [h ? `${h} h` : '', rest || !h ? `${rest} min` : ''].filter(Boolean).join(' ');
};
export const took = (seconds: number) => (seconds < 60 ? `${seconds} s` : minutes(Math.round(seconds / 60)));

/** Marks without trailing zeros: 2, 0.5, 121.48. */
export const mark = (n: number) => String(Math.round(n * 100) / 100);
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "today", "yesterday", "5 days ago". */
export const ago = (iso?: string | null) => {
  if (!iso) return '';
  const then = new Date(iso);
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(then).setHours(0, 0, 0, 0)) / 86_400_000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
};
/** The letter of the option shown in this place. */
export const letterAt = (i: number) => 'abcdefgh'[i] ?? '';
/** An answer in words: "(a) (c)" by the places of the options, or a number, or "2.4 to 2.6". */
export const answerText = (q: { type: QuestionType; options?: { key: string }[] }, keys: string[]) =>
  q.type === 'NUMERIC'
    ? keys.join(' to ')
    : (q.options ?? [])
        .flatMap((o, i) => (keys.includes(o.key) ? [`(${letterAt(i)})`] : []))
        .join(' ');
/** The right answer in words, with any other one that is accepted: "(b) or (d)". */
export const rightText = (q: { type: QuestionType; options?: { key: string }[] }, correct: string[], also: string[][] = []) =>
  [correct, ...also].map((a) => answerText(q, a)).join(' or ');
/** The number of a question: as printed, or its place in the section. */
export const numberOf = (q: PaperQuestion, inSection: PaperQuestion[]) => q.label ?? String(inSection.indexOf(q) + 1);
/** "4 marks · −1 if wrong · choose all that apply". */
export const marksLine = (q: PaperQuestion) =>
  [
    `${mark(q.marks)} mark${q.marks === 1 ? '' : 's'}`,
    q.negativeMarks ? `−${mark(q.negativeMarks)} if wrong` : '',
    q.type === 'MULTIPLE_CORRECT' ? 'choose all that apply' : q.type === 'NUMERIC' ? 'the answer is a number' : '',
    q.partial ? 'part marks' : '',
    q.wordLimit ? `up to ${q.wordLimit} words` : '',
  ]
    .filter(Boolean)
    .join(' · ');

export const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';

/** Replaces the current screen, keeping params. */
export const swap = (key: ScreenKey, params?: Record<string, string>) => router.replace({ pathname: R[key], params } as Href);
