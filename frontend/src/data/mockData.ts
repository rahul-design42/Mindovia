export const mockUser = {
  name: 'Rahul Sharma',
  exam: 'UPSC 2025 Aspirant',
  location: 'Delhi',
  streak: 12,
  xp: 4820,
  xpMax: 5000,
  level: 'Expert',
  levelNumber: 8,
};

export const mockProgress = {
  overallPercentage: 62,
  hoursThisWeek: 24,
  topicsDone: 138,
};

export const mockTargets = [
  { id: '1', title: 'Read 2 Current Affairs articles', completed: true },
  { id: '2', title: 'Complete 20 Polity MCQs', completed: true },
  { id: '3', title: 'Revise Chapter: Fundamental Rights', completed: false },
  { id: '4', title: 'Watch Economy video lecture', completed: false },
];

export const mockSubjectProgress = [
  { id: '1', name: 'History', progress: 74, color: '#fca311', icon: 'bank' },
  { id: '2', name: 'Geography', progress: 58, color: '#20c997', icon: 'map' },
  { id: '3', name: 'Polity', progress: 81, color: '#0077b6', icon: 'gavel' },
  { id: '4', name: 'Economy', progress: 47, color: '#dc3545', icon: 'line-chart' },
  { id: '5', name: 'Environment', progress: 62, color: '#28a745', icon: 'leaf' },
  { id: '6', name: 'Sci & Tech', progress: 35, color: '#6f42c1', icon: 'flask' },
];

export const mockRecentActivity = [
  { id: '1', title: 'Completed Mock Test #14', time: '2h ago', score: '68%', type: 'test' },
  { id: '2', title: 'Studied Polity — Chapter 5', time: '5h ago', duration: '45 min', type: 'study' },
  { id: '3', title: 'Earned badge: 10-Day Streak', time: 'Yesterday', reward: '+50 XP', type: 'badge' },
];

export const mockMockTests = {
  stats: {
    taken: 14,
    avgAccuracy: 71,
    bestRank: 620,
  },
  recommended: [
    { id: '1', title: 'Full Mock Test', subtitle: 'GS Paper I + CSAT', questions: 200, time: 120, difficulty: 'Hard', type: 'Full' },
    { id: '2', title: 'Polity Sectional Test', subtitle: 'Constitution & Governance', questions: 50, time: 40, difficulty: 'Medium', type: 'Sectional' },
  ],
  upcoming: [
    { id: '1', title: 'Weekly Grand Test #18', date: 'Sun, Jan 12 · 10:00 AM', registered: '12.4K', type: 'Live' },
    { id: '2', title: 'Economy Special Test', date: 'Tue, Jan 14 · 7:00 PM', registered: '6.1K', type: 'Live' },
  ],
  previous: [
    { id: '1', title: 'Mock Test #14 — Full Length', date: 'Jan 8', score: 112, maxScore: 200, accuracy: 68, percentile: 74, rank: 1840 },
    { id: '2', title: 'History Sectional Test', date: 'Jan 5', score: 38, maxScore: 50, accuracy: 82, percentile: 88, rank: 620 },
    { id: '3', title: 'CSAT Practice Set #3', date: 'Jan 2', score: 55, maxScore: 80, accuracy: 71, percentile: 65, rank: 2240 },
  ],
};

export const mockProfile = {
  stats: {
    studyHours: 248,
    testsTaken: 14,
    topicsDone: 138,
    currentRank: 1204,
  },
  badges: [
    { id: '1', name: '12-Day Streak', icon: 'fire', color: '#ff7b00' },
    { id: '2', name: 'Speed Reader', icon: 'flash', color: '#00b4d8' },
    { id: '3', name: 'Top 5%', icon: 'trophy', color: '#ffb703' },
    { id: '4', name: 'Consistency', icon: 'star', color: '#ffc300' },
    { id: '5', name: '80%+ Accuracy', icon: 'bullseye', color: '#20c997' },
    { id: '6', name: 'Mock Master', icon: 'medal', color: '#9d4edd' },
  ],
  savedNotes: [
    { id: '1', subject: 'Polity', title: 'Fundamental Rights — Article 12–35' },
    { id: '2', subject: 'Economy', title: 'Monetary Policy Tools — RBI' },
    { id: '3', subject: 'History', title: 'Revolt of 1857 — Key Causes' },
  ],
  completedCourses: [
    { id: '1', title: 'Ancient History Module', progress: 100 },
    { id: '2', title: 'Basics of Indian Polity', progress: 100 },
  ]
};
