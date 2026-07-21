import mongoose, { Schema, Document } from 'mongoose';

export interface IRecommendation extends Document {
  userId: mongoose.Types.ObjectId;
  type: 'practice' | 'revision' | 'break' | 'goal';
  message: string;
  actionUrl?: string;
  priority: 'low' | 'medium' | 'high';
  isDismissed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const RecommendationSchema: Schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['practice', 'revision', 'break', 'goal'], required: true },
  message: { type: String, required: true },
  actionUrl: { type: String },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  isDismissed: { type: Boolean, default: false }
}, { timestamps: true });

export default mongoose.models.Recommendation || mongoose.model<IRecommendation>('Recommendation', RecommendationSchema);
