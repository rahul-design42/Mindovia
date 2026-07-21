import mongoose, { Schema, Document } from 'mongoose';

export interface IDailyGoal extends Document {
  userId: mongoose.Types.ObjectId;
  targetMinutes: number;
  createdAt: Date;
  updatedAt: Date;
}

const DailyGoalSchema: Schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  targetMinutes: { type: Number, required: true, default: 60 }
}, { timestamps: true });

export default mongoose.models.DailyGoal || mongoose.model<IDailyGoal>('DailyGoal', DailyGoalSchema);
