import mongoose, { Schema, Document } from 'mongoose';

export interface IQuestionTag extends Document {
  name: string;
  category?: string; // e.g. 'subject', 'topic', 'difficulty'
  institutionId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const QuestionTagSchema: Schema = new Schema({
  name: { type: String, required: true, unique: true },
  category: { type: String },
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution' }
}, { timestamps: true });

export default mongoose.models.QuestionTag || mongoose.model<IQuestionTag>('QuestionTag', QuestionTagSchema);
