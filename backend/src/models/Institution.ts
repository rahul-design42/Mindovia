import mongoose, { Schema, Document } from 'mongoose';

export interface IInstitution extends Document {
  name: string;
  slug: string;
  logo?: string;
  banner?: string;
  description?: string;
  institutionType: string;
  website?: string;
  email?: string;
  phone?: string;
  address?: string;
  country?: string;
  state?: string;
  city?: string;
  postalCode?: string;
  reviewNote?: string;
  /** The head of the institution, as shown on its page. */
  director?: string;
  /**
   * Roles for staff. The one with builtIn 'Teacher' holds what a plain teacher may do; the others
   * are made by the institution and given to teachers one by one. Owner and admins may do everything.
   */
  roles: mongoose.Types.DocumentArray<{ _id: mongoose.Types.ObjectId; name: string; permissions: string[]; builtIn?: string }>;
  status: 'Active' | 'Pending Approval' | 'Rejected' | 'Suspended' | 'Closing' | 'Closed' | 'Archived';
  ownerId: mongoose.Types.ObjectId;
  
  studentJoinCode?: string;
  teacherJoinCode?: string;
  joinCodeStatus: 'Active' | 'Disabled';
  joinCodeCreatedAt?: Date;
  joinCodeLastRegeneratedAt?: Date;
  
  // Settings that don't belong in the root level can go here
  settings?: {
    studentJoining?: 'Auto Approve' | 'Require Approval';
    teacherJoining?: 'Auto Approve' | 'Require Approval';
    teachersCanInvite?: boolean;
    requiredJoiningFields?: string[];
    allowMultipleClassMembership?: boolean;
    timezone?: string;
    language?: string;
    visibility?: 'Public' | 'Private';
    /** Students see every class of the institution, not only the ones they are in. */
    showClasses?: boolean;
    /** Teachers and students under 18 of the same class may message each other. */
    childChat?: boolean;
    /** How attendance is taken. `low`: below this percentage a student is short. */
    attendance?: { by: 'day' | 'subject'; low: number; leaveCounts: boolean };
    /** Who may mark shared institution/class events on the calendar (personal events are always allowed). */
    calendarPosting?: 'admins' | 'staff' | 'everyone';
    /** Role keys allowed to mark shared calendar events: 'Teacher', 'Student', or custom role _id strings. */
    calendarPostingRoles?: string[];
    themeColor?: string;
    academicSession?: string;
    teacherPermissions?: {
      createClasses?: boolean;
      editClasses?: boolean;
      createSubjects?: boolean;
      createTests?: boolean;
      publishTests?: boolean;
      uploadResources?: boolean;
      createAnnouncements?: boolean;
      viewAnalytics?: boolean;
    };
    studentPolicies?: {
      uploadPersonalExams?: boolean;
      downloadResources?: boolean;
      viewLeaderboard?: boolean;
      accessPreviousYearPapers?: boolean;
    };
  };
  
  closedAt?: Date;
  recoveryEndsAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const InstitutionSchema: Schema = new Schema({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  logo: { type: String },
  banner: { type: String },
  description: { type: String },
  institutionType: { type: String, required: true },
  website: { type: String },
  email: { type: String },
  phone: { type: String },
  address: { type: String },
  country: { type: String },
  state: { type: String },
  city: { type: String },
  postalCode: { type: String },
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  director: { type: String },
  roles: [{
    name: { type: String, required: true },
    permissions: [{ type: String }],
    builtIn: { type: String }
  }],
  
  studentJoinCode: { type: String, unique: true, sparse: true },
  teacherJoinCode: { type: String, unique: true, sparse: true },
  joinCodeStatus: { type: String, enum: ['Active', 'Disabled'], default: 'Active' },
  joinCodeCreatedAt: { type: Date },
  joinCodeLastRegeneratedAt: { type: Date },

  settings: {
    studentJoining: { type: String, enum: ['Auto Approve', 'Require Approval'], default: 'Require Approval' },
    teacherJoining: { type: String, enum: ['Auto Approve', 'Require Approval'], default: 'Require Approval' },
    teachersCanInvite: { type: Boolean, default: true },
    requiredJoiningFields: [{ type: String }],
    allowMultipleClassMembership: { type: Boolean, default: false },
    timezone: { type: String, default: 'UTC' },
    language: { type: String, default: 'English' },
    visibility: { type: String, enum: ['Public', 'Private'], default: 'Public' },
    showClasses: { type: Boolean, default: true },
    childChat: { type: Boolean, default: true },
    attendance: {
      by: { type: String, enum: ['day', 'subject'], default: 'day' },
      low: { type: Number, default: 75 },
      leaveCounts: { type: Boolean, default: false }
    },
    themeColor: { type: String },
    academicSession: { type: String },
    teacherPermissions: {
      createClasses: { type: Boolean, default: true },
      editClasses: { type: Boolean, default: true },
      createSubjects: { type: Boolean, default: true },
      createTests: { type: Boolean, default: true },
      publishTests: { type: Boolean, default: true },
      uploadResources: { type: Boolean, default: true },
      createAnnouncements: { type: Boolean, default: true },
      viewAnalytics: { type: Boolean, default: true }
    },
    studentPolicies: {
      uploadPersonalExams: { type: Boolean, default: true },
      downloadResources: { type: Boolean, default: true },
      viewLeaderboard: { type: Boolean, default: true },
      accessPreviousYearPapers: { type: Boolean, default: true }
    }
  },
  status: { 
    type: String, 
    enum: ['Active', 'Pending Approval', 'Rejected', 'Suspended', 'Closing', 'Closed', 'Archived'], 
    default: 'Pending Approval' 
  },
  reviewNote: { type: String },
  closedAt: { type: Date },
  recoveryEndsAt: { type: Date }
}, { timestamps: true });

export default mongoose.models.Institution || mongoose.model<IInstitution>('Institution', InstitutionSchema);
