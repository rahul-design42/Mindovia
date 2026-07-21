import mongoose, { Schema, Document } from 'mongoose';

export interface IExamDraft extends Document {
  ownerId: mongoose.Types.ObjectId;
  institutionId?: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  category?: string;
  durationMinutes: number;
  totalMarks: number;
  passingMarks?: number;
  negativeMarking?: boolean;
  instructions: string[];
  language: string;
  visibility: 'private' | 'institution' | 'public';
  scheduledAt?: Date;
  examData: any; // The internal JSON representation of the exam
  status: 'draft' | 'published';
  createdAt: Date;
  updatedAt: Date;
}

const ExamDraftSchema: Schema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution' },
  title: { type: String, required: true },
  description: { type: String },
  category: { type: String, default: 'Custom' },
  durationMinutes: { type: Number, default: 120 },
  totalMarks: { type: Number, default: 100 },
  passingMarks: { type: Number },
  negativeMarking: { type: Boolean, default: true },
  instructions: [{ type: String }],
  language: { type: String, default: 'english' },
  visibility: { type: String, enum: ['private', 'institution', 'public'], default: 'private' },
  scheduledAt: { type: Date },
  examData: { type: Schema.Types.Mixed, default: {} },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' }
}, { timestamps: true });

export default mongoose.models.ExamDraft || mongoose.model<IExamDraft>('ExamDraft', ExamDraftSchema);
