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
  recoveryEndsAt?: string | Date | null;
}
