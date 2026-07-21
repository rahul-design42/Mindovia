import mongoose, { Schema, Document } from 'mongoose';

export interface IQuestionResponse extends Document {
  attemptId: mongoose.Types.ObjectId;
  questionId: mongoose.Types.ObjectId;
  selectedOption?: string; // For MCQ
  descriptiveAnswer?: string; // For essay/descriptive
  attachments?: any[]; // Array of objects containing uri, name, type
  status: 'not_visited' | 'not_answered' | 'answered' | 'marked_for_review' | 'answered_and_marked_for_review';
  timeSpentSeconds: number;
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
  timeSpentSeconds: { type: Number, default: 0 }
}, { timestamps: true });

// Ensure one response per question per attempt
QuestionResponseSchema.index({ attemptId: 1, questionId: 1 }, { unique: true });

export default mongoose.models.QuestionResponse || mongoose.model<IQuestionResponse>('QuestionResponse', QuestionResponseSchema);
