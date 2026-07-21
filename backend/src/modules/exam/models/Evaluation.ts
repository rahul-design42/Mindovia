import mongoose, { Schema, Document } from 'mongoose';

export interface IEvaluation extends Document {
  responseId: mongoose.Types.ObjectId;
  evaluatorId: mongoose.Types.ObjectId; // The teacher grading it
  marksAwarded: number;
  remarks?: string;
  isCompleted: boolean;
}

const EvaluationSchema: Schema = new Schema({
  responseId: { type: Schema.Types.ObjectId, ref: 'QuestionResponse', required: true, unique: true },
  evaluatorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  marksAwarded: { type: Number, required: true },
  remarks: { type: String },
  isCompleted: { type: Boolean, default: false }
}, { timestamps: true });

export default mongoose.models.Evaluation || mongoose.model<IEvaluation>('Evaluation', EvaluationSchema);
