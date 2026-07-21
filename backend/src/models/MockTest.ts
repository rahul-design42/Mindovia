import mongoose, { Schema, Document } from 'mongoose';

export interface IMockTest extends Document {
  title: string;
  duration: number;
  totalQuestions: number;
}

const MockTestSchema: Schema = new Schema({
  title: { type: String, required: true },
  duration: { type: Number, required: true },
  totalQuestions: { type: Number, required: true }
}, { timestamps: true });

export default mongoose.model<IMockTest>('MockTest', MockTestSchema);
