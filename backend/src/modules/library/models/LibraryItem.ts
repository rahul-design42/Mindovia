import mongoose, { Schema } from 'mongoose';

/**
 * One past paper one person has added: a link, never a copy. It also holds what they know of its questions, by the
 * question's place in the paper, in short names, as there can be very many of these:
 * r right, w wrong, s streak, d due, l last state, p last picked, a last at, b bookmarked at (see QuestionRecord).
 */
const LibraryItemSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  paperId: { type: String, required: true },
  records: { type: Schema.Types.Mixed, default: undefined }
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

LibraryItemSchema.index({ userId: 1, paperId: 1 }, { unique: true });

export default mongoose.models.LibraryItem || mongoose.model('LibraryItem', LibraryItemSchema);
