import mongoose, { Schema, Document } from 'mongoose';

export interface IMessage extends Document {
  conversationId: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  receiverId: mongoose.Types.ObjectId;
  text: string;
  attachments: {
    fileUrl: string;
    fileName: string;
    fileSize: number;
    messageType: string;
  }[];
  replyTo?: mongoose.Types.ObjectId;
  timestamp: Date;
  edited: boolean;
  deletedForMe: mongoose.Types.ObjectId[];
  deletedForEveryone: boolean;
  deliveredAt?: Date;
  seenAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema: Schema = new Schema({
  conversationId: { type: Schema.Types.ObjectId, ref: 'Chat', required: true },
  senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  receiverId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, default: '' },
  attachments: [{
    fileUrl: String,
    fileName: String,
    fileSize: Number,
    messageType: { type: String, enum: ['image', 'video', 'document', 'audio'] }
  }],
  replyTo: { type: Schema.Types.ObjectId, ref: 'Message' },
  timestamp: { type: Date, default: Date.now },
  edited: { type: Boolean, default: false },
  deletedForMe: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  deletedForEveryone: { type: Boolean, default: false },
  deliveredAt: { type: Date },
  seenAt: { type: Date, default: null }
}, { timestamps: true });

MessageSchema.index({ conversationId: 1, timestamp: -1 });
MessageSchema.index({ senderId: 1 });

export default mongoose.models.Message || mongoose.model<IMessage>('Message', MessageSchema);
