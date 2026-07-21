import mongoose, { Schema, Document } from 'mongoose';

export interface IUserProgress extends Document {
  user: mongoose.Types.ObjectId;
  completedTopics: number;
}

const UserProgressSchema: Schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  completedTopics: { type: Number, default: 0 }
}, { timestamps: true });

export default mongoose.model<IUserProgress>('UserProgress', UserProgressSchema);
