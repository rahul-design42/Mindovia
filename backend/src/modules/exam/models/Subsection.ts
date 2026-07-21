import mongoose, { Schema, Document } from 'mongoose';

export interface ISubsection extends Document {
  examId: mongoose.Types.ObjectId;
  sectionId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  order: number;
  totalQuestions: number;
  mandatoryAttemptCount?: number;
}

const SubsectionSchema: Schema = new Schema({
  examId: { type: Schema.Types.ObjectId, ref: 'Exam', required: true },
  sectionId: { type: Schema.Types.ObjectId, ref: 'Section', required: true },
  title: { type: String, required: true },
  description: { type: String },
  order: { type: Number, default: 0 },
  totalQuestions: { type: Number, default: 0 },
  mandatoryAttemptCount: { type: Number }
}, { timestamps: true });

export default mongoose.models.Subsection || mongoose.model<ISubsection>('Subsection', SubsectionSchema);
