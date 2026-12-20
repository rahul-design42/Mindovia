import mongoose, { Schema, Document } from 'mongoose';

/**
 * One chat: between two people (direct) or among many (group).
 *
 * Every message in it gets the next number (`seq`). What each member has received and read is kept as
 * two such numbers on the member, so ticks, unread counts and "read by" need no writes to the messages.
 */
export interface IConversationMember {
  userId: mongoose.Types.ObjectId;
  role: 'owner' | 'admin' | 'member';
  joinedAt: Date;
  /** Messages up to this number came before the person joined, or were cleared by them: not shown to them. */
  floorSeq: number;
  /** Highest message that reached one of the person's devices, and the highest they have seen. */
  deliveredSeq: number;
  readSeq: number;
  /** Quiet until then. A far-off date means always. */
  mutedUntil?: Date | null;
}

export interface IConversation extends Document {
  kind: 'direct' | 'group';
  /** Direct only: the two ids in order, joined by ':'. Makes sure two people have one chat. */
  pair?: string;
  /**
   * Direct only. `request`: started by someone the other person shares no institution with;
   * it opens when the other person accepts or answers.
   */
  status: 'open' | 'request';
  requestedBy?: mongoose.Types.ObjectId;
  /** The other person accepted a request. Without this, an open chat lasts only as long as the two share an institution. */
  accepted?: boolean;
  /** A chat that closed and was asked for again: the request counts from after this message. */
  requestSeq?: number;
  // Group only.
  name: string;
  description: string;
  avatar: string;
  onlyAdminsPost: boolean;
  members: IConversationMember[];
  seq: number;
  lastAt: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const MemberSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  role: { type: String, enum: ['owner', 'admin', 'member'], default: 'member' },
  joinedAt: { type: Date, default: Date.now },
  floorSeq: { type: Number, default: 0 },
  deliveredSeq: { type: Number, default: 0 },
  readSeq: { type: Number, default: 0 },
  mutedUntil: { type: Date, default: null }
}, { _id: false });

const ConversationSchema: Schema = new Schema({
  kind: { type: String, enum: ['direct', 'group'], required: true },
  pair: { type: String },
  status: { type: String, enum: ['open', 'request'], default: 'open' },
  requestedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  accepted: { type: Boolean },
  requestSeq: { type: Number },
  name: { type: String, default: '' },
  description: { type: String, default: '' },
  avatar: { type: String, default: '' },
  onlyAdminsPost: { type: Boolean, default: false },
  members: [MemberSchema],
  seq: { type: Number, default: 0 },
  lastAt: { type: Date, default: Date.now },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });
ConversationSchema.index({ pair: 1 }, { unique: true, partialFilterExpression: { pair: { $type: 'string' } } });
ConversationSchema.index({ 'members.userId': 1, lastAt: -1 });

export default mongoose.models.Conversation || mongoose.model<IConversation>('Conversation', ConversationSchema);
