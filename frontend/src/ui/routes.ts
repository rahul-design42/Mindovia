/** Every screen of the new UI, by design number. Screens link through this list only. */
export const R = {
  all: '/ui',
  welcome: '/',
  signIn: '/ui/auth/sign-in',
  signUp: '/ui/auth/sign-up',
  verifyEmail: '/ui/auth/verify-email',
  resetPassword: '/ui/auth/reset-password',
  restoreAccount: '/ui/auth/restore-account',
  studentHome: '/ui/home/student',
  teacherHome: '/ui/home/teacher',
  institutionHome: '/ui/home/institution',
  notifications: '/ui/home/notifications',
  adminOverview: '/ui/admin/overview',
  adminUsers: '/ui/admin/users',
  adminExams: '/ui/admin/exams',
  adminModeration: '/ui/admin/moderation',
  adminSettings: '/ui/admin/settings',
  learn: '/ui/learn',
  personal: '/ui/learn/personal',
  myExams: '/ui/learn/my-exams',
  practice: '/ui/learn/practice',
  revision: '/ui/learn/revision',
  progress: '/ui/learn/progress',
  createExam: '/ui/exam/create',
  importPaper: '/ui/exam/import',
  reviewImport: '/ui/exam/review-import',
  editExam: '/ui/exam/edit',
  editQuestion: '/ui/exam/edit-question',
  publish: '/ui/exam/publish',
  instructions: '/ui/exam/instructions',
  attempt: '/ui/exam/attempt',
  result: '/ui/exam/result',
  solutions: '/ui/exam/solutions',
  attempts: '/ui/exam/attempts',
  submissions: '/ui/exam/submissions',
  evaluate: '/ui/exam/evaluate',
  joinCode: '/ui/space/join',
  createInstitution: '/ui/space/create',
  institutionStatus: '/ui/space/status',
  space: '/ui/space',
  classDetail: '/ui/space/class',
  library: '/ui/space/library',
  lecture: '/ui/space/lecture',
  shareResource: '/ui/space/share-resource',
  homework: '/ui/space/homework',
  createHomework: '/ui/space/create-homework',
  checkHomework: '/ui/space/check-homework',
  spaceSettings: '/ui/space/settings',
  inbox: '/ui/chat',
  conversation: '/ui/chat/conversation',
  findPeople: '/ui/chat/find',
  createGroup: '/ui/chat/create-group',
  groupInfo: '/ui/chat/group-info',
  chatSettings: '/ui/chat/settings',
  profile: '/ui/profile',
  educator: '/ui/profile/educator',
  account: '/ui/profile/account',
  help: '/ui/profile/help',
  editProfile: '/ui/profile/edit',
  goal: '/ui/profile/goal',
  changePassword: '/ui/profile/change-password',
  deleteAccount: '/ui/profile/delete',
} as const;

export type ScreenKey = keyof typeof R;

/** The home screen for a role. */
export const homeFor = (role?: string): ScreenKey =>
  role === 'Platform Admin'
    ? 'adminOverview'
    : role === 'Institution Admin'
      ? 'institutionHome'
      : role === 'Teacher'
        ? 'teacherHome'
        : 'studentHome';
