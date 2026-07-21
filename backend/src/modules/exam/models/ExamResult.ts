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
  accuracyPercentage: number;
  timeTakenSeconds: number;
  
  // Institution Specific
  rank?: number;
  percentile?: number;
  classAverage?: number;
  topperScore?: number;
  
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
  accuracyPercentage: { type: Number, required: true },
  timeTakenSeconds: { type: Number, required: true },

  rank: { type: Number },
  percentile: { type: Number },
  classAverage: { type: Number },
  topperScore: { type: Number },

  teacherRemarks: { type: String },
  isEvaluated: { type: Boolean, default: false }, // Useful if descriptive questions are pending
  published: { type: Boolean, default: true } // Personal are auto-published, institution can be delayed
}, { timestamps: true });

export default mongoose.models.ExamResult || mongoose.model<IExamResult>('ExamResult', ExamResultSchema);
