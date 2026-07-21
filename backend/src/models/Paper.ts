import mongoose, { Schema, Document } from 'mongoose';

export interface IPaper extends Document {
  title: string;
  year: number;
  examType: string;
  paperType: string;
  pdfUrl: string;
  uploadStatus: 'pending' | 'processing' | 'completed' | 'failed';
  uploadedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PaperSchema: Schema = new Schema({
  title: { type: String, required: true },
  year: { type: Number, required: true },
  examType: { type: String, required: true },
  paperType: { type: String, required: true },
  pdfUrl: { type: String, required: true },
  uploadStatus: { type: String, enum: ['pending', 'processing', 'completed', 'failed'], default: 'pending' },
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

export default mongoose.models.Paper || mongoose.model<IPaper>('Paper', PaperSchema);
