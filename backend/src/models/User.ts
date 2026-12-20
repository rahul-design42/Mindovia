import mongoose, { Schema, Document } from 'mongoose';
import './Badge';

export interface IUser extends Document {
  displayName: string;
  username: string;
  email: string;
  password?: string;
  emailVerified: boolean;
  /** Set only on a sign-up whose email is not verified yet. MongoDB deletes the account at this time. */
  verifyBy?: Date;
  passwordChangedAt?: Date;
  avatar: string;
  globalRole: 'User' | 'Student' | 'Teacher' | 'Institution Admin' | 'Platform Admin';
  streak: number;
  rank: number;
  badges: mongoose.Types.ObjectId[];
  preferences: Record<string, any>;
  isOnline: boolean;
  lastSeen: Date;
  targetExamination?: string;
  currentStage?: string;
  targetYear?: number;
  /** Details of the institution to open once the email is verified. Only on an unfinished institution sign-up. */
  pendingInstitution?: Record<string, any> | null;
  attemptNumber?: string;
  secondaryExam?: string;
  privacySettings: {
    messageMe: 'Everyone' | 'Contacts',
    addMeToGroups: 'Everyone' | 'Invite'
  };
  blockedUsers: mongoose.Types.ObjectId[];
  /** Students only. Missing on accounts from before it was asked: the app asks before anything else. */
  birthDate?: Date;
  /** Which privacy policy and terms the person agreed to, and when. */
  agreed?: { version: string; at: Date };
  deletionStatus: 'Active' | 'Pending Deletion' | 'Deleted';
  /** Set while a platform admin has suspended the account: it cannot sign in. */
  suspendedAt?: Date | null;
  suspendReason?: string;
  /** What the person was before being made a platform admin, to go back to. */
  roleBeforeAdmin?: string;
  deletedAt?: Date;
  recoveryEndsAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema: Schema = new Schema({
  displayName: { type: String, required: true },
  username: { 
    type: String, 
    required: true, 
    unique: true, 
    lowercase: true, 
    match: /^[a-z0-9_]{3,30}$/ 
  },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String },
  emailVerified: { type: Boolean, default: false },
  verifyBy: { type: Date },
  passwordChangedAt: { type: Date },
  avatar: { type: String },
  globalRole: { 
    type: String, 
    enum: ['User', 'Student', 'Teacher', 'Institution Admin', 'Platform Admin'], 
    default: 'Student' 
  },
  streak: { type: Number, default: 0 },
  rank: { type: Number },
  badges: [{ type: Schema.Types.ObjectId, ref: 'Badge' }],
  preferences: { type: Object },
  isOnline: { type: Boolean, default: false },
  lastSeen: { type: Date },
  targetExamination: { type: String },
  currentStage: { type: String },
  targetYear: { type: Number },
  pendingInstitution: { type: Schema.Types.Mixed, select: false },
  attemptNumber: { type: String },
  secondaryExam: { type: String },
  privacySettings: {
    messageMe: { type: String, enum: ['Everyone', 'Contacts'], default: 'Everyone' },
    addMeToGroups: { type: String, enum: ['Everyone', 'Invite'], default: 'Everyone' }
  },
  birthDate: { type: Date },
  agreed: { type: new Schema({ version: String, at: Date }, { _id: false }) },
  blockedUsers: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  suspendedAt: { type: Date, default: null },
  suspendReason: { type: String },
  roleBeforeAdmin: { type: String },
  deletionStatus: { 
    type: String, 
    enum: ['Active', 'Pending Deletion', 'Deleted'], 
    default: 'Active' 
  },
  deletedAt: { type: Date },
  recoveryEndsAt: { type: Date }
}, { timestamps: true });

// Unfinished sign-ups are not kept: MongoDB removes them once verifyBy has passed.
UserSchema.index({ verifyBy: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model<IUser>('User', UserSchema);
