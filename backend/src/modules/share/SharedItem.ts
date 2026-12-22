import mongoose, { Schema, Document } from 'mongoose';

export const SHARED_KINDS = ['exam', 'paper', 'homework', 'note', 'lecture'] as const;
export type SharedKind = (typeof SHARED_KINDS)[number];

/**
 * Something sent in a chat, as it was at that moment. Whoever gets the message can make a copy of their own from it,
 * whatever becomes of the original. It lives as long as a message, or a copy kept for reports, points to it.
 */
export interface ISharedItem extends Document {
  kind: SharedKind;
  title: string;
  /** One line about it: "12 questions · 40 marks". */
  line: string;
  /** What it was made from: an exam, a past paper's name, homework, a class's note, or a saved copy. */
  sourceId: string;
  by: mongoose.Types.ObjectId;
  /** Its content. For a past paper nothing: that is the same for everyone. */
  pack: any;
  /** The addresses of its files, which it shares with the original. */
  files: string[];
  createdAt: Date;
}

const SharedItemSchema: Schema = new Schema({
  kind: { type: String, enum: SHARED_KINDS, required: true },
  title: { type: String, required: true },
  line: { type: String, default: '' },
  sourceId: { type: String, required: true },
  by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  pack: { type: Schema.Types.Mixed },
  files: { type: [String], index: true }
}, { timestamps: true });
SharedItemSchema.index({ by: 1, createdAt: -1 });

/** What a message remembers about it. */
export const SharedRef = new Schema({ itemId: { type: Schema.Types.ObjectId }, kind: String, title: String, line: String }, { _id: false });
export type SharedRefType = { itemId: mongoose.Types.ObjectId; kind: SharedKind; title: string; line: string };

export default mongoose.models.SharedItem || mongoose.model<ISharedItem>('SharedItem', SharedItemSchema);
