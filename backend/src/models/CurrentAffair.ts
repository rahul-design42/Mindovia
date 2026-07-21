import mongoose, { Schema, Document } from 'mongoose';

export interface ICurrentAffair extends Document {
  title: string;
  summary: string;
  category: string;
  publishedAt: Date;
}

const CurrentAffairSchema: Schema = new Schema({
  title: { type: String, required: true },
  summary: { type: String },
  category: { type: String },
  publishedAt: { type: Date, default: Date.now }
}, { timestamps: true });

export default mongoose.model<ICurrentAffair>('CurrentAffair', CurrentAffairSchema);
