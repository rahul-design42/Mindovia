import mongoose, { Schema, Document } from 'mongoose';

/** A text, a picture or both that several questions of one section are about. */
export interface IPassage extends Document {
  examId: mongoose.Types.ObjectId;
  text: string;
  image?: { url: string; name: string; type: string; size: number };
}

const PassageSchema: Schema = new Schema({
  examId: { type: Schema.Types.ObjectId, ref: 'Exam', required: true, index: true },
  text: { type: String, default: '' },
  image: { type: Schema.Types.Mixed },
  files: { type: [String], default: undefined, index: true }
}, { timestamps: true });

export default mongoose.models.Passage || mongoose.model<IPassage>('Passage', PassageSchema);
