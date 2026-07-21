import mongoose, { Schema, Document } from 'mongoose';

export interface IExamRules extends Document {
  examId: mongoose.Types.ObjectId;
  allowCalculator: boolean;
  allowBackNavigation: boolean;
  allowReview: boolean;
  showSolutionsImmediately: boolean;
  allowFullscreenExit: boolean;
  lateEntryBufferMinutes: number;
}

const ExamRulesSchema: Schema = new Schema({
  examId: { type: Schema.Types.ObjectId, ref: 'Exam', required: true, unique: true },
  allowCalculator: { type: Boolean, default: false },
  allowBackNavigation: { type: Boolean, default: true },
  allowReview: { type: Boolean, default: true },
  showSolutionsImmediately: { type: Boolean, default: false }, // For personal exams, maybe true
  allowFullscreenExit: { type: Boolean, default: true },
  lateEntryBufferMinutes: { type: Number, default: 0 } // For institution exams
}, { timestamps: true });

export default mongoose.models.ExamRules || mongoose.model<IExamRules>('ExamRules', ExamRulesSchema);
