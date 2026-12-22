import mongoose, { Schema, Document } from 'mongoose';
import { FileSchema, StoredFile } from './Material';

/** Homework, a note or a lecture somebody shared in a chat, kept by the person who added it. Theirs alone: the class it came from does not touch it. */
export interface ISavedItem extends Document {
  ownerId: mongoose.Types.ObjectId;
  kind: 'homework' | 'note' | 'lecture';
  title: string;
  text: string;
  subject: string;
  url: string;
  file?: StoredFile;
  /** The shared copy it was made from, so that adding it twice gives one. */
  sharedFrom?: mongoose.Types.ObjectId;
  /** Homework the person has finished. */
  done: boolean;
  createdAt: Date;
}

const SavedItemSchema: Schema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  kind: { type: String, enum: ['homework', 'note', 'lecture'], required: true },
  title: { type: String, required: true },
  text: { type: String, default: '' },
  subject: { type: String, default: '' },
  url: { type: String, default: '' },
  file: { type: FileSchema },
  sharedFrom: { type: Schema.Types.ObjectId },
  done: { type: Boolean, default: false }
}, { timestamps: true });
SavedItemSchema.index({ ownerId: 1, createdAt: -1 });
SavedItemSchema.index({ ownerId: 1, sharedFrom: 1 }, { unique: true, partialFilterExpression: { sharedFrom: { $type: 'objectId' } } });
SavedItemSchema.index({ 'file.url': 1 }, { sparse: true });

export default mongoose.models.SavedItem || mongoose.model<ISavedItem>('SavedItem', SavedItemSchema);
