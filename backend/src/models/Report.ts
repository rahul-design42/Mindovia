import mongoose, { Schema, Document } from 'mongoose';

/**
 * Someone told Mindoviaa about a person, a chat message or an institution. Platform admins answer it.
 * A reported message is copied into `snapshot` when the report is made: messages are stored encrypted and may be deleted later.
 */
export interface IReport extends Document {
  reporterId: mongoose.Types.ObjectId;
  kind: 'user' | 'message' | 'institution';
  /** The person, message or institution reported. */
  targetId: mongoose.Types.ObjectId;
  /** The person behind it: the person themselves, or the sender of the message. Empty for an institution. */
  reportedUserId?: mongoose.Types.ObjectId;
  reason: 'spam' | 'harassment' | 'inappropriate' | 'cheating' | 'fake' | 'other';
  description: string;
  snapshot: string;
  status: 'open' | 'resolved';
  /** dismissed: nothing wrong. removed: the message was deleted. suspended: the account or institution was suspended. */
  resolution?: 'dismissed' | 'removed' | 'suspended';
  resolvedBy?: mongoose.Types.ObjectId;
  resolvedAt?: Date;
  createdAt: Date;
}

export const REPORT_REASONS = ['spam', 'harassment', 'inappropriate', 'cheating', 'fake', 'other'];

const ReportSchema: Schema = new Schema({
  reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  kind: { type: String, enum: ['user', 'message', 'institution'], required: true },
  targetId: { type: Schema.Types.ObjectId, required: true },
  reportedUserId: { type: Schema.Types.ObjectId, ref: 'User' },
  reason: { type: String, enum: REPORT_REASONS, required: true },
  description: { type: String, default: '' },
  snapshot: { type: String, default: '' },
  status: { type: String, enum: ['open', 'resolved'], default: 'open' },
  resolution: { type: String, enum: ['dismissed', 'removed', 'suspended'] },
  resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  resolvedAt: { type: Date }
}, { timestamps: true });
ReportSchema.index({ status: 1, createdAt: 1 });
ReportSchema.index({ reporterId: 1, targetId: 1, status: 1 });
ReportSchema.index({ reportedUserId: 1 });

export default mongoose.models.Report || mongoose.model<IReport>('Report', ReportSchema);
