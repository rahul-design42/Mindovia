import mongoose, { Schema, Document } from 'mongoose';

export interface IRevisionPlan extends Document {
  user: mongoose.Types.ObjectId;
  topics: string[];
}

const RevisionPlanSchema: Schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  topics: [{ type: String }]
}, { timestamps: true });

export default mongoose.model<IRevisionPlan>('RevisionPlan', RevisionPlanSchema);
