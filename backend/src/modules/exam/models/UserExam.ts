import mongoose, { Schema, Document } from 'mongoose';

export interface IUserExam extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  questionCount: number;
  durationMinutes: number;
  tags?: string[];
  examData: any; // The full JSON structure
  status: 'draft' | 'published' | 'archived';
  createdAt: Date;
  updatedAt: Date;
}

const UserExamSchema: Schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  description: { type: String },
  questionCount: { type: Number, required: true },
  durationMinutes: { type: Number, required: true, default: 60 },
  tags: [{ type: String }],
  examData: { type: Schema.Types.Mixed, required: true },
  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'published' }
}, { timestamps: true });

export default mongoose.models.UserExam || mongoose.model<IUserExam>('UserExam', UserExamSchema);
