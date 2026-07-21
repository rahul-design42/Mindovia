import mongoose, { Schema, Document } from 'mongoose';

export interface ICourse extends Document {
  title: string;
  description: string;
  image: string;
  duration: number;
  enrolledCount: number;
}

const CourseSchema: Schema = new Schema({
  title: { type: String, required: true },
  description: { type: String },
  image: { type: String },
  duration: { type: Number },
  enrolledCount: { type: Number, default: 0 }
}, { timestamps: true });

export default mongoose.model<ICourse>('Course', CourseSchema);
