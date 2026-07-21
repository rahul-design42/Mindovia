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
  scheduledAt?: Date; // Keep for backward compatibility, prefer publishSettings
  publishSettings?: {
    startAt: Date;
    durationMinutes: number;
    endAt: Date;
    timezone?: string;
    lateEntryAllowed?: boolean;
    lateEntryBufferMinutes?: number;
    resultVisibility?: 'IMMEDIATE' | 'AFTER_EVALUATION' | 'MANUAL';
    hideRank?: boolean;
  };
  randomization?: {
    sectionOrder: 'fixed' | 'random';
    questionOrder: 'fixed' | 'random';
  };
  createdAt: Date;
  updatedAt: Date;
}

const ExamSchema: Schema = new Schema({
  title: { type: String, required: true },
  description: { type: String },
  examCategory: { type: String, enum: ['PERSONAL', 'INSTITUTION'], default: 'PERSONAL' },
  examType: { type: String, required: true },
  paperType: { type: String },
  subject: { type: String },
  year: { type: Number },
  durationMinutes: { type: Number, required: true },
  totalMarks: { type: Number, required: true },
  totalQuestions: { type: Number, required: true },
  language: { type: String, default: 'english' },
  instructions: [{ type: String }],
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  visibility: { type: String, enum: ['private', 'institution', 'public'], default: 'public' },
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution' },
  ownerId: { type: Schema.Types.ObjectId, ref: 'User' },
  scheduledAt: { type: Date },
  publishSettings: {
    startAt: { type: Date },
    durationMinutes: { type: Number },
    endAt: { type: Date },
    timezone: { type: String, default: 'Asia/Kolkata' },
    lateEntryAllowed: { type: Boolean, default: false },
    lateEntryBufferMinutes: { type: Number },
    resultVisibility: { type: String, enum: ['IMMEDIATE', 'AFTER_EVALUATION', 'MANUAL'], default: 'IMMEDIATE' },
    hideRank: { type: Boolean, default: false }
  },
  randomization: {
    sectionOrder: { type: String, enum: ['fixed', 'random'], default: 'fixed' },
    questionOrder: { type: String, enum: ['fixed', 'random'], default: 'fixed' }
  }
}, { timestamps: true });

export default mongoose.models.Exam || mongoose.model<IExam>('Exam', ExamSchema);
