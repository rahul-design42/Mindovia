/** SAMPLE DATA for the design preview only. Never import this from a production screen. */

/** Daily accuracy, oldest first. The last entry is today. */
export const history = [
  { acc: 53, n: 30 }, { acc: 51, n: 22 }, { acc: 52, n: 40 }, { acc: 55, n: 35 }, { acc: 58, n: 41 },
  { acc: 59, n: 28 }, { acc: 58, n: 36 }, { acc: 57, n: 40 }, { acc: 59, n: 44 }, { acc: 63, n: 31 },
  { acc: 65, n: 40 }, { acc: 65, n: 25 }, { acc: 66, n: 42 }, { acc: 68, n: 40 }, { acc: 71, n: 26 },
];
export const DAYS_AHEAD = 7;

export const exams = [
  { inDays: 2, title: 'GS Paper I full mock', time: '9:30 am', length: '2 hours', by: 'Sankalp Institute' },
  { inDays: 4, title: 'Reading comprehension', time: '6:00 pm', length: '45 min', by: 'Personal' },
];

export const plan = [
  { id: 'p1', title: 'Read: Centre–State relations', note: 'Polity notes', min: 20, done: true, hindi: false },
  { id: 'p2', title: 'Practise 14 more questions', note: 'Economy', min: 25, done: false, hindi: false },
  { id: 'p3', title: 'Revise 12 mistakes', note: 'From Mock 6', min: 15, done: false, hindi: false },
  { id: 'p4', title: 'निबंध: भारत में जल संकट', note: 'Homework, due tomorrow', min: 40, done: false, hindi: true },
];

export const subjects = [
  { name: 'Polity', acc: 82, topics: [['Emergency provisions', 64], ['Parliamentary committees', 69]] },
  { name: 'History', acc: 74, topics: [['Bhakti and Sufi movements', 52], ['Peasant revolts', 58]] },
  { name: 'Environment', acc: 69, topics: [['Ramsar sites', 48], ['Climate agreements', 55]] },
  { name: 'Geography', acc: 63, topics: [['Monsoon patterns', 44], ['Ocean currents', 51]] },
  { name: 'Science', acc: 52, topics: [['Satellites and orbits', 38], ['Biotechnology', 45]] },
  { name: 'Economy', acc: 47, topics: [['Inflation and the RBI', 33], ['Balance of payments', 41]] },
] as { name: string; acc: number; topics: [string, number][] }[];

export const daily = {
  subject: 'Polity',
  question: 'The Rajya Sabha passes a resolution, and Parliament can now make laws on a State List subject. Which Article allows this?',
  options: ['Article 249', 'Article 250', 'Article 252', 'Article 253'],
  correct: 0,
  explanation: 'Article 249 needs two-thirds of the members present and voting. The resolution lasts up to one year and can be renewed.',
};
