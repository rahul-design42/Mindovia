/** SAMPLE DATA for the design preview only. Never import this from a production screen. */
import { c } from './tokens';

export type SubjectKey = 'polity' | 'history' | 'geography' | 'economy' | 'environment' | 'science';

export const subjects: Record<SubjectKey, { name: string; color: string; tint: string; text: string; done: number; total: number; next: string }> = {
  history: { name: 'History', color: c.marigold, tint: '#FFF0C7', text: c.ink, done: 212, total: 340, next: 'Bhakti and Sufi movements' },
  geography: { name: 'Geography', color: c.leaf, tint: '#D3F4E2', text: c.ink, done: 148, total: 310, next: 'Monsoon patterns' },
  polity: { name: 'Polity', color: c.cobalt, tint: '#DEE2FF', text: c.white, done: 265, total: 320, next: 'Centre–State relations' },
  economy: { name: 'Economy', color: c.coral, tint: '#FFE0D8', text: c.ink, done: 96, total: 280, next: 'Inflation and the RBI' },
  environment: { name: 'Environment', color: c.aqua, tint: '#D0F3F6', text: c.ink, done: 130, total: 220, next: 'Wetlands and Ramsar sites' },
  science: { name: 'Science', color: c.orchid, tint: '#F6DEFA', text: c.ink, done: 71, total: 240, next: 'Satellites and orbits' },
};

export const deckOrder: SubjectKey[] = ['history', 'geography', 'polity', 'economy', 'environment', 'science'];

export const goalTotal = 40;
/** Subject of each question already answered today. */
export const answeredToday: SubjectKey[] = [
  ...Array<SubjectKey>(8).fill('polity'),
  ...Array<SubjectKey>(7).fill('history'),
  ...Array<SubjectKey>(6).fill('geography'),
  ...Array<SubjectKey>(5).fill('economy'),
];

export const daily = {
  subject: 'polity' as SubjectKey,
  question: 'The Rajya Sabha passes a resolution, and Parliament can now make laws on a State List subject. Which Article allows this?',
  options: ['Article 249', 'Article 250', 'Article 252', 'Article 253'],
  correct: 0,
  explanation:
    'Article 249 needs support from two-thirds of the members present and voting. The resolution lasts up to one year and can be renewed.',
};

export const exams = [
  { id: 'e1', title: 'GS Paper I full mock', by: 'Sankalp Institute for Civil Services', inDays: 2, time: '9:30 am', length: '2 hours', color: c.marigold },
  { id: 'e2', title: 'Reading comprehension', by: 'Personal', inDays: 4, time: '6:00 pm', length: '45 min', color: c.white },
];

export const homework = [
  { id: 'h1', title: 'Essay: Is cooperative federalism working?', group: 'Polity batch B', due: 'Due tomorrow, 9:00 am', urgent: true },
  { id: 'h2', title: 'निबंध: भारत में जल संकट और समाधान', group: 'Hindi medium, batch A', due: 'Due in 3 days', urgent: false },
  { id: 'h3', title: 'Map work: Himalayan river systems', group: 'Geography foundation', due: 'Due in 5 days', urgent: false },
];
