import mongoose, { Schema, Document } from 'mongoose';

export interface IMutedChat extends Document {
  userId: mongoose.Types.ObjectId;
  chatId: mongoose.Types.ObjectId;
  muteUntil: Date;
  createdAt: Date;
  updatedAt: Date;
}

const MutedChatSchema: Schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  chatId: { type: Schema.Types.ObjectId, ref: 'Chat', required: true },
  muteUntil: { type: Date, required: true }
}, { timestamps: true });

MutedChatSchema.index({ userId: 1, chatId: 1 }, { unique: true });

export default mongoose.models.MutedChat || mongoose.model<IMutedChat>('MutedChat', MutedChatSchema);
