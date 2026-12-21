import mongoose, { Schema, Document } from 'mongoose';
import { FileSchema, StoredFile } from '../../../models/Material';
import { SharedRef, SharedRefType } from '../../share/SharedItem';

/**
 * What a message said before it was edited, deleted for everyone, or went with a declined request. Nobody sees it in
 * the app; it is read only when someone who received the message reports it or its sender. Kept 90 days, then removed
 * with its files by `purgeKeptMessages`. Encrypted like the message was.
 */
export const KEEP_DAYS = 90;
export interface IKeptMessage extends Document {
  messageId: mongoose.Types.ObjectId;
  conversationId: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  /** Everyone who was in the chat and could have read it. */
  to: mongoose.Types.ObjectId[];
  why: 'edited' | 'deleted' | 'chat removed';
  body: { encryptedMessage: string; iv: string; authTag: string } | null;
  files: StoredFile[];
  shared?: SharedRefType;
  sentAt: Date;
  keptAt: Date;
}
const KeptMessageSchema: Schema = new Schema({
  messageId: { type: Schema.Types.ObjectId, required: true, index: true },
  conversationId: { type: Schema.Types.ObjectId, required: true },
  senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  to: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  why: { type: String, enum: ['edited', 'deleted', 'chat removed'], required: true },
  body: { type: new Schema({ encryptedMessage: String, iv: String, authTag: String }, { _id: false }), default: null },
  files: [FileSchema],
  shared: { type: SharedRef },
  sentAt: { type: Date, required: true },
  keptAt: { type: Date, default: Date.now, index: true }
});
KeptMessageSchema.index({ 'shared.itemId': 1 }, { sparse: true });
KeptMessageSchema.index({ senderId: 1, to: 1, sentAt: -1 });

export default mongoose.models.KeptMessage || mongoose.model<IKeptMessage>('KeptMessage', KeptMessageSchema);
