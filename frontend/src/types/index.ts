export interface User {
  _id: string;
  name: string;
  email: string;
  avatar?: string;
  role: string;
  streak: number;
  rank?: number;
  badges?: string[];
  preferences?: any;
  globalRole?: string;
  displayName?: string;
  username?: string;
  targetExamination?: string;
  targetYear?: number;
  passwordChangedAt?: string;
  /** Students only. */
  birthDate?: string | null;
  deletionStatus?: 'Active' | 'Pending Deletion' | 'Deleted';
  recoveryEndsAt?: string | Date | null;
}
