import mongoose, { Schema, Document } from 'mongoose';

export interface IExamAttempt extends Document {
  userId: mongoose.Types.ObjectId;
  examId?: mongoose.Types.ObjectId; // Optional for purely practice sessions
  sessionType: 'PERSONAL_LEARNING' | 'INSTITUTION' | 'PRACTICE';
  
  startTime: Date;
  endTime?: Date;
  submitted: boolean;
  
  // To handle the timer gracefully if the user disconnects
  lastActivityTime: Date;
  
  scheduledEndTime?: Date;

  /** True when the attempt was closed because the student left the exam screen too often. */
  endedForLeaving?: boolean;
  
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
  sessionType: { type: String, enum: ['PERSONAL_LEARNING', 'INSTITUTION', 'PRACTICE'], required: true },
  
  startTime: { type: Date, default: Date.now },
  endTime: { type: Date },
  submitted: { type: Boolean, default: false },
  
  lastActivityTime: { type: Date, default: Date.now },
  
  scheduledEndTime: { type: Date },
  endedForLeaving: { type: Boolean },
  
  integrityEvents: [{
    type: { type: String, required: true },
    timestamp: { type: Date, required: true },
    durationSeconds: { type: Number },
    metadata: { type: Schema.Types.Mixed }
  }],
  
  resolvedQuestionOrder: [{ type: Schema.Types.ObjectId, ref: 'Question' }]
}, { timestamps: true });

export default mongoose.models.ExamAttempt || mongoose.model<IExamAttempt>('ExamAttempt', ExamAttemptSchema);
