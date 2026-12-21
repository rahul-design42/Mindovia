import mongoose, { Schema, Document } from 'mongoose';

export interface IExam extends Document {
  title: string;
  description?: string;
  examCategory: 'PERSONAL' | 'INSTITUTION';
  examType: string;
  paperType?: string;
  subject?: string;
  year?: number;
  durationMinutes: number;
  totalMarks: number;
  totalQuestions: number;
  language: string;
  instructions: string[];
  status: 'draft' | 'published';
  visibility: 'private' | 'institution' | 'public';
  institutionId?: mongoose.Types.ObjectId;
  ownerId?: mongoose.Types.ObjectId;
  /** Made from something shared in a chat, so that adding it twice gives one exam. */
  sharedFrom?: mongoose.Types.ObjectId;
  /** Taken down by a platform admin: nobody but its owner sees it, and it cannot be taken. */
  blocked?: boolean;
  blockedReason?: string;
  /** Grows each time the answer key is corrected, so that marking under way notices. */
  keyVersion?: number;
  /** Set while its attempts are being marked again. */
  remarking?: boolean;
  /** Students were told that the results set for a time are out. */
  resultsTold?: boolean;
  scheduledAt?: Date; // Keep for backward compatibility, prefer publishSettings
  publishSettings?: {
    startAt: Date;
    durationMinutes: number;
    endAt: Date;
    timezone?: string;
    lateEntryAllowed?: boolean;
    lateEntryBufferMinutes?: number;
    resultVisibility?: 'IMMEDIATE' | 'AFTER_EVALUATION' | 'MANUAL' | 'SCHEDULED';
    /** Leaving the exam screen this many times ends the attempt. 0 or missing: leaving is only recorded. */
    leaveLimit?: number;
    /** With SCHEDULED: when students may see their marks. */
    resultsAt?: Date;
    hideRank?: boolean;
  };
  randomization?: {
    sectionOrder: 'fixed' | 'random';
    questionOrder: 'fixed' | 'random';
    optionOrder?: 'fixed' | 'random';
  };
  createdAt: Date;
  updatedAt: Date;
}

const ExamSchema: Schema = new Schema({
  title: { type: String, required: true },
  description: { type: String },
  examCategory: { type: String, enum: ['PERSONAL', 'INSTITUTION'], default: 'PERSONAL' },
  examType: { type: String, default: 'General' },
  paperType: { type: String },
  subject: { type: String },
  year: { type: Number },
  durationMinutes: { type: Number, default: 60 },
  totalMarks: { type: Number, default: 0 },
  totalQuestions: { type: Number, default: 0 },
  language: { type: String, default: 'english' },
  instructions: [{ type: String }],
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  visibility: { type: String, enum: ['private', 'institution', 'public'], default: 'public' },
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution' },
  ownerId: { type: Schema.Types.ObjectId, ref: 'User' },
  sharedFrom: { type: Schema.Types.ObjectId },
  blocked: { type: Boolean, default: false },
  blockedReason: { type: String },
  keyVersion: { type: Number, default: 0 },
  remarking: { type: Boolean },
  resultsTold: { type: Boolean },
  scheduledAt: { type: Date },
  publishSettings: {
    startAt: { type: Date },
    durationMinutes: { type: Number },
    endAt: { type: Date },
    timezone: { type: String, default: 'Asia/Kolkata' },
    lateEntryAllowed: { type: Boolean, default: false },
    lateEntryBufferMinutes: { type: Number },
    resultVisibility: { type: String, enum: ['IMMEDIATE', 'AFTER_EVALUATION', 'MANUAL', 'SCHEDULED'], default: 'IMMEDIATE' },
    resultsAt: { type: Date },
    leaveLimit: { type: Number },
    hideRank: { type: Boolean, default: false }
  },
  randomization: {
    sectionOrder: { type: String, enum: ['fixed', 'random'], default: 'fixed' },
    questionOrder: { type: String, enum: ['fixed', 'random'], default: 'fixed' },
    optionOrder: { type: String, enum: ['fixed', 'random'], default: 'fixed' }
  }
}, { timestamps: true });

ExamSchema.index({ ownerId: 1, updatedAt: -1 });
ExamSchema.index({ ownerId: 1, sharedFrom: 1 }, { unique: true, partialFilterExpression: { sharedFrom: { $type: 'objectId' } } });
ExamSchema.index({ institutionId: 1, status: 1, createdAt: -1 });
ExamSchema.index({ status: 1, createdAt: -1 });
ExamSchema.index({ remarking: 1 }, { sparse: true });
ExamSchema.index({ 'publishSettings.resultVisibility': 1, 'publishSettings.resultsAt': 1 });

export default mongoose.models.Exam || mongoose.model<IExam>('Exam', ExamSchema);
