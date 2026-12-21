import mongoose, { Schema } from 'mongoose';

/**
 * One attempt at a past paper, whole in one small document. `answers` is by the question's place in the paper:
 * a the chosen letters or the number, t what was written, f marked to come back to, r when it was given (only while
 * the attempt runs), m marks the person gave their own written answer, n their note on it.
 */
const LibraryAttemptSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  paperId: { type: String, required: true },
  startTime: { type: Date, required: true },
  scheduledEndTime: { type: Date, required: true },
  endTime: { type: Date },
  submitted: { type: Boolean, default: false },
  /** Counted into the person's records (revision and progress). */
  noted: { type: Boolean },
  answers: { type: Schema.Types.Mixed, default: {} },
  /** Set when it is marked; `v` is the version of the paper it was marked with. */
  result: { type: Schema.Types.Mixed }
}, { minimize: false, versionKey: false });

LibraryAttemptSchema.index({ userId: 1, paperId: 1, startTime: 1 });
// One running attempt per paper, whatever is tapped twice.
LibraryAttemptSchema.index({ userId: 1, paperId: 1 }, { unique: true, partialFilterExpression: { submitted: false } });

export default mongoose.models.LibraryAttempt || mongoose.model('LibraryAttempt', LibraryAttemptSchema);
