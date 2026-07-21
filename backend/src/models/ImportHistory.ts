import mongoose, { Schema, Document } from 'mongoose';

export interface IImportHistory extends Document {
  importedBy: mongoose.Types.ObjectId;
  examId: mongoose.Types.ObjectId;
  schemaVersion: string;
  importedAt: Date;
  status: 'success' | 'failed';
  errorLog?: string;
}

const ImportHistorySchema: Schema = new Schema({
  importedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  examId: { type: Schema.Types.ObjectId, ref: 'Exam' },
  schemaVersion: { type: String, required: true },
  importedAt: { type: Date, default: Date.now },
  status: { type: String, enum: ['success', 'failed'], default: 'success' },
  errorLog: { type: String }
}, { timestamps: true });

export default mongoose.models.ImportHistory || mongoose.model<IImportHistory>('ImportHistory', ImportHistorySchema);
