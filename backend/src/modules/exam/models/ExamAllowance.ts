import mongoose, { Schema, Document } from 'mongoose';

/** What a teacher allowed one student in one exam: more time, or a chance to take it after it closed. */
export interface IExamAllowance extends Document {
  examId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  extraMinutes: number;
  /** The student may start until then, even if the exam has closed for the others. They get the full time. */
  until?: Date;
  /** Who allowed what, and when. */
  changes: { by: mongoose.Types.ObjectId; at: Date; what: string }[];
}

const ExamAllowanceSchema: Schema = new Schema({
  examId: { type: Schema.Types.ObjectId, ref: 'Exam', required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  extraMinutes: { type: Number, default: 0 },
  until: { type: Date },
  changes: [new Schema({ by: { type: Schema.Types.ObjectId, ref: 'User' }, at: Date, what: String }, { _id: false })]
}, { timestamps: true });

ExamAllowanceSchema.index({ examId: 1, userId: 1 }, { unique: true });

export default mongoose.models.ExamAllowance || mongoose.model<IExamAllowance>('ExamAllowance', ExamAllowanceSchema);
