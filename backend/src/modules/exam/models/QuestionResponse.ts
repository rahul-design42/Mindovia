import mongoose, { Schema, Document } from 'mongoose';

export interface IQuestionResponse extends Document {
  attemptId: mongoose.Types.ObjectId;
  questionId: mongoose.Types.ObjectId;
  selectedOption?: string; // For MCQ
  descriptiveAnswer?: string; // For essay/descriptive
  attachments?: any[]; // Array of objects containing uri, name, type
  status: 'not_visited' | 'not_answered' | 'answered' | 'marked_for_review' | 'answered_and_marked_for_review';
  timeSpentSeconds: number;
  /** Marked by the student to come back to. */
  flagged: boolean;
  /** When the student gave this answer (the device's clock set to the server's). An older one arriving late is not taken. */
  rev?: number;
  /** Set when the attempt is marked. For a written answer, by the person who evaluates it. */
  marksAwarded?: number;
  feedback?: string;
  evaluatedBy?: mongoose.Types.ObjectId;
}

const QuestionResponseSchema: Schema = new Schema({
  attemptId: { type: Schema.Types.ObjectId, ref: 'ExamAttempt', required: true, index: true },
  questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
  selectedOption: { type: String },
  descriptiveAnswer: { type: String },
  attachments: { type: [Schema.Types.Mixed], default: [] },
  status: { 
      type: String, 
      enum: ['not_visited', 'not_answered', 'answered', 'marked_for_review', 'answered_and_marked_for_review'],
      default: 'not_visited'
  },
  timeSpentSeconds: { type: Number, default: 0 },
  flagged: { type: Boolean, default: false },
  rev: { type: Number },
  marksAwarded: { type: Number },
  feedback: { type: String },
  evaluatedBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

// Ensure one response per question per attempt
QuestionResponseSchema.index({ attemptId: 1, questionId: 1 }, { unique: true });

export default mongoose.models.QuestionResponse || mongoose.model<IQuestionResponse>('QuestionResponse', QuestionResponseSchema);
