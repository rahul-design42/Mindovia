import mongoose, { Schema, Document } from 'mongoose';

export interface ILearningActivity extends Document {
  userId: mongoose.Types.ObjectId;
  activityType: 'question_solved' | 'exam_attempted' | 'exam_uploaded' | 'bookmark_added' | 'bookmark_removed' | 'revision_completed' | 'practice_session' | 'mock_test' | 'pyq_attempt';
  relatedEntityId?: mongoose.Types.ObjectId;
  relatedEntityType?: 'Question' | 'UserExam' | 'Exam' | 'Subject' | 'Topic';
  duration: number; // in seconds
  metadata?: any;
  createdAt: Date;
  updatedAt: Date;
}

const LearningActivitySchema: Schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  activityType: { 
    type: String, 
    required: true,
    enum: ['question_solved', 'exam_attempted', 'exam_uploaded', 'bookmark_added', 'bookmark_removed', 'revision_completed', 'practice_session', 'mock_test', 'pyq_attempt']
  },
  relatedEntityId: { type: Schema.Types.ObjectId },
  relatedEntityType: { type: String, enum: ['Question', 'UserExam', 'Exam', 'Subject', 'Topic'] },
  duration: { type: Number, default: 0 },
  metadata: { type: Schema.Types.Mixed }
}, { timestamps: true });

export default mongoose.models.LearningActivity || mongoose.model<ILearningActivity>('LearningActivity', LearningActivitySchema);
