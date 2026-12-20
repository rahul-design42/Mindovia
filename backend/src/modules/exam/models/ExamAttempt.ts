import mongoose, { Schema, Document } from 'mongoose';

export interface IExamAttempt extends Document {
  userId: mongoose.Types.ObjectId;
  examId?: mongoose.Types.ObjectId; // Optional for purely practice sessions
  /** SET_ASIDE: a teacher let the student take the exam again, and the later attempt counts instead. */
  sessionType: 'PERSONAL_LEARNING' | 'INSTITUTION' | 'PRACTICE' | 'SET_ASIDE';
  
  startTime: Date;
  endTime?: Date;
  submitted: boolean;
  
  // To handle the timer gracefully if the user disconnects
  lastActivityTime: Date;
  
  scheduledEndTime?: Date;

  /** True when the attempt was closed because the student left the exam screen too often. */
  endedForLeaving?: boolean;
  /** True once its answers have been counted into the person's question records (revision and progress). */
  noted?: boolean;
  
  /** Closed, and its marks not worked out yet. */
  toMark?: boolean;
  
  integrityEvents?: {
    type: string;
    timestamp: Date;
    durationSeconds?: number;
    metadata?: any;
  }[];
  
  // Shuffled sequence for this specific student
  resolvedQuestionOrder: mongoose.Types.ObjectId[];
}

const ExamAttemptSchema: Schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  examId: { type: Schema.Types.ObjectId, ref: 'Exam' },
  sessionType: { type: String, enum: ['PERSONAL_LEARNING', 'INSTITUTION', 'PRACTICE', 'SET_ASIDE'], required: true },
  
  startTime: { type: Date, default: Date.now },
  endTime: { type: Date },
  submitted: { type: Boolean, default: false },
  
  lastActivityTime: { type: Date, default: Date.now },
  
  scheduledEndTime: { type: Date },
  endedForLeaving: { type: Boolean },
  noted: { type: Boolean },
  toMark: { type: Boolean },
  
  integrityEvents: [{
    type: { type: String, required: true },
    timestamp: { type: Date, required: true },
    durationSeconds: { type: Number },
    metadata: { type: Schema.Types.Mixed }
  }],
  
  resolvedQuestionOrder: [{ type: Schema.Types.ObjectId, ref: 'Question' }]
}, { timestamps: true });

// The database itself allows one attempt at an institution's exam, and one running attempt at any exam: a double
// tap, or two devices, cannot make a second one (see `start` in exam-engine.service.ts).
ExamAttemptSchema.index({ examId: 1, userId: 1 }, { unique: true, partialFilterExpression: { sessionType: 'INSTITUTION' } });
ExamAttemptSchema.index({ userId: 1, examId: 1 }, { unique: true, partialFilterExpression: { submitted: false, examId: { $exists: true } } });
ExamAttemptSchema.index({ examId: 1, submitted: 1, scheduledEndTime: 1 });
ExamAttemptSchema.index({ userId: 1, submitted: 1, endTime: 1 });
// What the server looks for every half minute: time over but not submitted, and submitted but not marked.
ExamAttemptSchema.index({ scheduledEndTime: 1 }, { partialFilterExpression: { submitted: false } });
ExamAttemptSchema.index({ toMark: 1 }, { sparse: true });

export default mongoose.models.ExamAttempt || mongoose.model<IExamAttempt>('ExamAttempt', ExamAttemptSchema);
