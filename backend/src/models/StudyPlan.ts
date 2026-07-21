import mongoose, { Schema, Document } from 'mongoose';

export interface IStudyPlan extends Document {
  user: mongoose.Types.ObjectId;
  title: string;
  targets: string[];
}

const StudyPlanSchema: Schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  targets: [{ type: String }]
}, { timestamps: true });

export default mongoose.model<IStudyPlan>('StudyPlan', StudyPlanSchema);
