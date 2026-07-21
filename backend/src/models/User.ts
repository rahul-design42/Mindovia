import mongoose, { Schema, Document } from 'mongoose';
import './Badge';

export interface IUser extends Document {
  displayName: string;
  username: string;
  email: string;
  password?: string;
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
  attemptNumber?: string;
  secondaryExam?: string;
  privacySettings: {
    messageMe: 'Everyone' | 'Contacts',
    addMeToGroups: 'Everyone' | 'Invite'
  };
  blockedUsers: mongoose.Types.ObjectId[];
  deletionStatus: 'Active' | 'Pending Deletion' | 'Deleted';
  deletedAt?: Date;
  recoveryEndsAt?: Date;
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
  email: { type: String, required: true, unique: true },
  password: { type: String },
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
  attemptNumber: { type: String },
  secondaryExam: { type: String },
  privacySettings: {
    messageMe: { type: String, enum: ['Everyone', 'Contacts'], default: 'Everyone' },
    addMeToGroups: { type: String, enum: ['Everyone', 'Invite'], default: 'Everyone' }
  },
  blockedUsers: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  deletionStatus: { 
    type: String, 
    enum: ['Active', 'Pending Deletion', 'Deleted'], 
    default: 'Active' 
  },
  deletedAt: { type: Date },
  recoveryEndsAt: { type: Date }
}, { timestamps: true });

export default mongoose.model<IUser>('User', UserSchema);
