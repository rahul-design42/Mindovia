import mongoose, { Schema, Document } from 'mongoose';

export interface IGroupMessage extends Document {
  groupId: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  text: string;
  attachments: {
    fileUrl: string;
    fileName: string;
    fileSize: number;
    messageType: string;
  }[];
  replyTo?: mongoose.Types.ObjectId;
  reactions: Map<string, string>;
  edited: boolean;
  deleted: boolean;
  deletedForMe: mongoose.Types.ObjectId[];
  timestamp: Date;
  seenBy: mongoose.Types.ObjectId[];
  isSystemMessage: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const GroupMessageSchema: Schema = new Schema({
  groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
  senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, default: '' },
  attachments: [{
    fileUrl: String,
    fileName: String,
    fileSize: Number,
    messageType: { type: String, enum: ['image', 'video', 'document', 'audio'] }
  }],
  replyTo: { type: Schema.Types.ObjectId, ref: 'GroupMessage' },
  reactions: { type: Map, of: String, default: {} },
  edited: { type: Boolean, default: false },
  deleted: { type: Boolean, default: false },
  deletedForMe: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  timestamp: { type: Date, default: Date.now },
  seenBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  isSystemMessage: { type: Boolean, default: false }
}, { timestamps: true });

GroupMessageSchema.index({ groupId: 1, timestamp: -1 });

export default mongoose.models.GroupMessage || mongoose.model<IGroupMessage>('GroupMessage', GroupMessageSchema);
