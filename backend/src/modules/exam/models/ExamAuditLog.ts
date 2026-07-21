import mongoose, { Schema, Document } from 'mongoose';

export interface IExamAuditLog extends Document {
  examId: string;
  institutionId?: string;
  deletedBy: mongoose.Types.ObjectId;
  deletedAt: Date;
  reason: string;
  action: 'DELETE';
  metadata: {
    attemptsRemoved: number;
    questionsRemoved: number;
    filesRemoved: number;
  };
}

const ExamAuditLogSchema: Schema = new Schema({
  examId: { type: String, required: true },
  institutionId: { type: String },
  deletedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  deletedAt: { type: Date, default: Date.now },
  reason: { type: String, default: 'Manual deletion via dashboard' },
  action: { type: String, enum: ['DELETE'], default: 'DELETE' },
  metadata: {
    attemptsRemoved: { type: Number, default: 0 },
    questionsRemoved: { type: Number, default: 0 },
    filesRemoved: { type: Number, default: 0 }
  }
});

export default mongoose.models.ExamAuditLog || mongoose.model<IExamAuditLog>('ExamAuditLog', ExamAuditLogSchema);
