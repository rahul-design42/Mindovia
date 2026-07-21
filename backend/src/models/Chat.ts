import mongoose, { Schema, Document } from 'mongoose';

export interface IChat extends Document {
  participants: mongoose.Types.ObjectId[];
  lastMessage?: string;
  lastMessageTime: Date;
  unreadCount: Map<string, number>;
  archivedBy: mongoose.Types.ObjectId[];
  deletedBy: mongoose.Types.ObjectId[];
  mutedBy: { userId: mongoose.Types.ObjectId, until: Date | null }[];
  status: 'pending' | 'accepted';
  initiatedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ChatSchema: Schema = new Schema({
  participants: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  lastMessage: { type: String },
  lastMessageTime: { type: Date, default: Date.now },
  unreadCount: { 
    type: Map,
    of: Number,
    default: {}
  },
  archivedBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  deletedBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  mutedBy: [{ 
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    until: { type: Date }
  }],
  status: { type: String, enum: ['pending', 'accepted'], default: 'accepted' },
  initiatedBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

ChatSchema.index({ participants: 1 });
ChatSchema.index({ lastMessageTime: -1 });

export default mongoose.models.Chat || mongoose.model<IChat>('Chat', ChatSchema);
