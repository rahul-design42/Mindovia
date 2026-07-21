import mongoose, { Schema, Document } from 'mongoose';

export interface IArchivedChat extends Document {
  userId: mongoose.Types.ObjectId;
  chatId: mongoose.Types.ObjectId;
  archived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ArchivedChatSchema: Schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  chatId: { type: Schema.Types.ObjectId, ref: 'Chat', required: true },
  archived: { type: Boolean, default: true }
}, { timestamps: true });

ArchivedChatSchema.index({ userId: 1, chatId: 1 }, { unique: true });

export default mongoose.models.ArchivedChat || mongoose.model<IArchivedChat>('ArchivedChat', ArchivedChatSchema);
