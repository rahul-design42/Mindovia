import mongoose, { Schema, Document } from 'mongoose';
import { FileSchema, StoredFile } from '../../../models/Material';
import { SharedRef, SharedRefType } from '../../share/SharedItem';

/**
 * One message. Its words are kept encrypted (`body`); the server opens them when it sends them out.
 * `system` messages are lines like "Meera added Arjun", written by the server.
 */
export interface IChatMessage extends Document {
  conversationId: mongoose.Types.ObjectId;
  seq: number;
  senderId: mongoose.Types.ObjectId;
  kind: 'text' | 'system';
  body: { encryptedMessage: string; iv: string; authTag: string } | null;
  files: StoredFile[];
  /** An exam, homework or something else of the app that was sent with it. */
  shared?: SharedRefType;
  replyTo?: mongoose.Types.ObjectId;
  /** Given by the sending device, so a message sent twice by a retry is kept once. */
  clientId?: string;
  editedAt?: Date;
  /** Deleted for everyone: the words and files are gone, the place stays. */
  deletedAt?: Date;
  /** People who deleted it only for themselves. */
  hiddenFor: mongoose.Types.ObjectId[];
  createdAt: Date;
}

const ChatMessageSchema: Schema = new Schema({
  conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
  seq: { type: Number, required: true },
  senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  kind: { type: String, enum: ['text', 'system'], default: 'text' },
  body: { type: new Schema({ encryptedMessage: String, iv: String, authTag: String }, { _id: false }), default: null },
  files: [FileSchema],
  shared: { type: SharedRef },
  replyTo: { type: Schema.Types.ObjectId, ref: 'ChatMessage' },
  clientId: { type: String },
  editedAt: { type: Date },
  deletedAt: { type: Date },
  hiddenFor: [{ type: Schema.Types.ObjectId, ref: 'User' }]
}, { timestamps: true });
ChatMessageSchema.index({ 'shared.itemId': 1 }, { sparse: true });
ChatMessageSchema.index({ conversationId: 1, seq: -1 }, { unique: true });
ChatMessageSchema.index({ conversationId: 1, senderId: 1, clientId: 1 }, { unique: true, partialFilterExpression: { clientId: { $type: 'string' } } });

export default mongoose.models.ChatMessage || mongoose.model<IChatMessage>('ChatMessage', ChatMessageSchema);
