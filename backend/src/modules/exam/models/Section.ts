import mongoose, { Schema, Document } from 'mongoose';

export interface ISection extends Document {
  examId: mongoose.Types.ObjectId;
  sectionId: string;
  title: string;
  description?: string;
  questionType: string;
  negativeMarks: number;
  attemptRule?: 'ALL' | 'AT_LEAST' | 'EXACTLY';
  attemptCount?: number;
  instructions: string[];
  parentSectionId?: mongoose.Types.ObjectId;
  order?: number;
}

const SectionSchema: Schema = new Schema({
  examId: { type: Schema.Types.ObjectId, ref: 'Exam', required: true },
  sectionId: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  title: { type: String, required: true },
  description: { type: String },
  questionType: { type: String, default: 'MIXED' },
  negativeMarks: { type: Number, default: 0 },
  attemptRule: { type: String, enum: ['ALL', 'AT_LEAST', 'EXACTLY'], default: 'ALL' },
  attemptCount: { type: Number },
  instructions: [{ type: String }],
  parentSectionId: { type: Schema.Types.ObjectId, ref: 'Section' },
  order: { type: Number, default: 0 }
}, { timestamps: true });

SectionSchema.index({ examId: 1, order: 1 });

export default mongoose.models.Section || mongoose.model<ISection>('Section', SectionSchema);
