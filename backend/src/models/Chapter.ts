import mongoose, { Schema, Document } from 'mongoose';

export interface IChapter extends Document {
  title: string;
  subjectId: mongoose.Types.ObjectId;
  completionPercentage: number;
}

const ChapterSchema: Schema = new Schema({
  title: { type: String, required: true },
  subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true },
  completionPercentage: { type: Number, default: 0 }
}, { timestamps: true });

export default mongoose.model<IChapter>('Chapter', ChapterSchema);
