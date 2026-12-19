import { router, type Href } from 'expo-router';

import { R, type ScreenKey } from './routes';

/* Shapes the exam screens get from /api/exams, and the words they share. */

export type QuestionType = 'SINGLE_CORRECT' | 'MULTIPLE_CORRECT' | 'DESCRIPTIVE';
export type Choice = { key: string; text: string };
export type PaperQuestion = {
  _id: string;
  sectionId: string;
  type: QuestionType;
  text: string;
  options: Choice[];
  marks: number;
  negativeMarks: number;
};
export type FullQuestion = PaperQuestion & { correct: string[]; explanation: string; modelAnswer: string; subject: string; topic: string };
export type SectionName = { _id: string; title: string };

export type ExamForEditing = {
  _id: string;
  title: string;
  durationMinutes: number;
  status: 'draft' | 'published';
  totalQuestions: number;
  totalMarks: number;
  attempts: number;
  sections: SectionName[];
  questions: FullQuestion[];
  /** Subjects and topics the owner has used before. */
  tags: { subject: string; topics: string[] }[];
};

export const TYPE_NAMES = ['Single correct', 'Multiple', 'Written'];
export const TYPES: QuestionType[] = ['SINGLE_CORRECT', 'MULTIPLE_CORRECT', 'DESCRIPTIVE'];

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
export const letters = (keys: string[]) => keys.map((k) => `(${k.toLowerCase()})`).join(' ');

export const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';

/** Replaces the current screen, keeping params. */
export const swap = (key: ScreenKey, params?: Record<string, string>) => router.replace({ pathname: R[key], params } as Href);
