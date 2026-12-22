import mongoose, { Schema, Document } from 'mongoose';

/** A file kept for a class: where it is, and what the person who sent it called it. */
export interface StoredFile {
  url: string;
  name: string;
  type: string;
  size: number;
}
export const FileSchema = new Schema({ url: String, name: String, type: String, size: Number }, { _id: false });

/**
 * Something a teacher shares with a class, kept in the class's library.
 * note: text, a file or a link to read. lecture: a link to a video, played in the app when it is from YouTube.
 */
export interface IMaterial extends Document {
  institutionId: mongoose.Types.ObjectId;
  classId: mongoose.Types.ObjectId;
  kind: 'note' | 'lecture';
  title: string;
  text: string;
  /** One of the class's subjects, by name, or ''. */
  subject: string;
  /** Optional grouping inside a subject, e.g. "Lecture 1", "Lecture 2". */
  lectureGroup?: string;
  url: string;
  file?: StoredFile;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const MaterialSchema: Schema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
  kind: { type: String, enum: ['note', 'lecture'], required: true },
  title: { type: String, required: true },
  text: { type: String, default: '' },
  subject: { type: String, default: '' },
  lectureGroup: { type: String, default: '' },
  url: { type: String, default: '' },
  file: { type: FileSchema },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

MaterialSchema.index({ 'file.url': 1 }, { sparse: true });

export default mongoose.models.Material || mongoose.model<IMaterial>('Material', MaterialSchema);
