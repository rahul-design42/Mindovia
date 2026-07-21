import mongoose, { Schema, Document } from 'mongoose';

export interface IAttempt extends Document {
  user: mongoose.Types.ObjectId;
  test: mongoose.Types.ObjectId;
  score: number;
  accuracy: number;
  timeSpent: number;
  status: string; // 'in-progress', 'completed'
}

const AttemptSchema: Schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  test: { type: Schema.Types.ObjectId, ref: 'Test', required: true },
  score: { type: Number, default: 0 },
  accuracy: { type: Number, default: 0 },
  timeSpent: { type: Number, default: 0 },
  status: { type: String, enum: ['started', 'in_progress', 'completed', 'abandoned'], default: 'completed' }
}, { timestamps: true });

export default mongoose.models.Attempt || mongoose.model<IAttempt>('Attempt', AttemptSchema);
