import mongoose, { Schema, Document } from 'mongoose';

/**
 * What one person knows about one question: how often they got it right and wrong, their last answer,
 * when it should come back for revision and whether they bookmarked it.
 * Written when an attempt is counted and each time a practice question is checked.
 */
export interface IQuestionRecord extends Document {
  userId: mongoose.Types.ObjectId;
  questionId: mongoose.Types.ObjectId;
  right: number;
  wrong: number;
  /** Right answers in a row since it was last missed. */
  streak: number;
  lastState?: 'right' | 'wrong' | 'skipped';
  /** The letters chosen last time, as stored on a response: "A" or "A,C". */
  lastPicked?: string;
  lastAt?: Date;
  /** Set while the question is in revision: the time it is next due. Empty once it is learned, or never missed. */
  dueAt?: Date | null;
  bookmarked: boolean;
}

const QuestionRecordSchema: Schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
  right: { type: Number, default: 0 },
  wrong: { type: Number, default: 0 },
  streak: { type: Number, default: 0 },
  lastState: { type: String, enum: ['right', 'wrong', 'skipped'] },
  lastPicked: { type: String },
  lastAt: { type: Date },
  dueAt: { type: Date, default: null },
  bookmarked: { type: Boolean, default: false }
}, { timestamps: true });

QuestionRecordSchema.index({ userId: 1, questionId: 1 }, { unique: true });

export default mongoose.models.QuestionRecord || mongoose.model<IQuestionRecord>('QuestionRecord', QuestionRecordSchema);
