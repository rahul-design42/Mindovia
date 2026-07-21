import mongoose, { Document, Schema } from 'mongoose';

export interface IAnalytics extends Document {
  user: mongoose.Types.ObjectId;
  data: Record<string, any>;
}

const AnalyticsSchema: Schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  data: { type: Object }
}, { timestamps: true });

export default mongoose.model<IAnalytics>('Analytics', AnalyticsSchema);
