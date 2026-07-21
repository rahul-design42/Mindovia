import mongoose, { Schema, Document } from 'mongoose';

export interface IBadge extends Document {
  name: string;
  icon: string;
  color: string;
}

const BadgeSchema: Schema = new Schema({
  name: { type: String, required: true },
  icon: { type: String },
  color: { type: String }
}, { timestamps: true });

export default mongoose.model<IBadge>('Badge', BadgeSchema);
