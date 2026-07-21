import mongoose, { Schema, Document } from 'mongoose';

export interface IRevisionQueue extends Document {
  userId: mongoose.Types.ObjectId;
  questionId: mongoose.Types.ObjectId;
  status: 'needs_revision' | 'revised';
  addedAt: Date;
  lastRevisedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const RevisionQueueSchema: Schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
  status: { type: String, enum: ['needs_revision', 'revised'], default: 'needs_revision' },
  addedAt: { type: Date, default: Date.now },
  lastRevisedAt: { type: Date }
}, { timestamps: true });

RevisionQueueSchema.index({ userId: 1, questionId: 1 }, { unique: true });

export default mongoose.models.RevisionQueue || mongoose.model<IRevisionQueue>('RevisionQueue', RevisionQueueSchema);
