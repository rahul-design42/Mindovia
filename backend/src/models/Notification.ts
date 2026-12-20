import mongoose, { Schema, Document } from 'mongoose';

/**
 * Something a person should know about, shown under the bell: a join request, a notice, homework, an exam.
 * Messages are not kept here; the inbox shows those. `link` says which screen opens when it is pressed.
 */
export interface INotification extends Document {
  userId: mongoose.Types.ObjectId;
  kind: 'request' | 'membership' | 'notice' | 'homework' | 'library' | 'exam' | 'class';
  title: string;
  body: string;
  link: { screen: string; params: Record<string, string> };
  readAt?: Date | null;
  createdAt: Date;
}

const NotificationSchema: Schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  kind: { type: String, required: true },
  title: { type: String, required: true },
  body: { type: String, default: '' },
  link: { type: new Schema({ screen: String, params: { type: Schema.Types.Mixed, default: {} } }, { _id: false }) },
  readAt: { type: Date, default: null }
}, { timestamps: true });
NotificationSchema.index({ userId: 1, createdAt: -1 });
NotificationSchema.index({ userId: 1, readAt: 1 });
// Kept for 60 days.
NotificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 86400 });

export default mongoose.models.Notification || mongoose.model<INotification>('Notification', NotificationSchema);
