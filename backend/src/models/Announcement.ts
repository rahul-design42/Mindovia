import mongoose, { Schema, Document } from 'mongoose';

export interface IAnnouncement extends Document {
  title: string;
  message: string;
  institutionId: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const AnnouncementSchema: Schema = new Schema({
  title: { type: String, required: true },
  message: { type: String, required: true },
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

AnnouncementSchema.index({ institutionId: 1, createdAt: -1 });

export default mongoose.models.Announcement || mongoose.model<IAnnouncement>('Announcement', AnnouncementSchema);
