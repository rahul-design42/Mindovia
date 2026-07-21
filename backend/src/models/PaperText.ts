import mongoose, { Schema, Document } from 'mongoose';

export interface IPaperText extends Document {
  paperId: mongoose.Types.ObjectId;
  extractedText: string;
  createdAt: Date;
  updatedAt: Date;
}

const PaperTextSchema: Schema = new Schema({
  paperId: { type: Schema.Types.ObjectId, ref: 'Paper', required: true, unique: true },
  extractedText: { type: String, required: true }
}, { timestamps: true });

export default mongoose.models.PaperText || mongoose.model<IPaperText>('PaperText', PaperTextSchema);
