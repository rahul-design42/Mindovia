import mongoose, { Schema, Document } from 'mongoose';

export interface ITest extends Document {
  title: string;
  year: number;
  subject: string;
  difficulty: string;
  questionCount: number;
  duration: number;
  isLive: boolean;
  liveDate?: Date;
  status: string;
}

const TestSchema: Schema = new Schema({
  title: { type: String, required: true },
  year: { type: Number },
  subject: { type: String },
  difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
  questionCount: { type: Number, required: true },
  duration: { type: Number, required: true },
  isLive: { type: Boolean, default: false },
  liveDate: { type: Date },
  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'published' }
}, { timestamps: true });

export default mongoose.models.Test || mongoose.model<ITest>('Test', TestSchema);
