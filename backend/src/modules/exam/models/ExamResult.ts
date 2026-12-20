import mongoose, { Schema, Document } from 'mongoose';

export interface IExamResult extends Document {
  attemptId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  examId: mongoose.Types.ObjectId;
  
  // Scoring
  totalScore: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  /** Several right answers of which only some were chosen. */
  partialCount?: number;
  accuracyPercentage: number;
  timeTakenSeconds: number;
  maxScore: number;
  /** Written answers still to be marked. */
  pendingEvaluation: number;
  
  /** A later attempt of the same student counts instead. */
  setAside?: boolean;

  // Review
  teacherRemarks?: string;
  isEvaluated: boolean;
  published: boolean;
}

const ExamResultSchema: Schema = new Schema({
  attemptId: { type: Schema.Types.ObjectId, ref: 'ExamAttempt', required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  examId: { type: Schema.Types.ObjectId, ref: 'Exam', required: true },
  
  totalScore: { type: Number, required: true },
  correctCount: { type: Number, required: true },
  incorrectCount: { type: Number, required: true },
  skippedCount: { type: Number, required: true },
  partialCount: { type: Number, default: 0 },
  setAside: { type: Boolean },
  accuracyPercentage: { type: Number, required: true },
  timeTakenSeconds: { type: Number, required: true },
  maxScore: { type: Number, default: 0 },
  pendingEvaluation: { type: Number, default: 0 },

  teacherRemarks: { type: String },
  isEvaluated: { type: Boolean, default: false }, // Useful if descriptive questions are pending
  published: { type: Boolean, default: true } // Personal are auto-published, institution can be delayed
}, { timestamps: true });

ExamResultSchema.index({ examId: 1, userId: 1, createdAt: 1 });
ExamResultSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.models.ExamResult || mongoose.model<IExamResult>('ExamResult', ExamResultSchema);
