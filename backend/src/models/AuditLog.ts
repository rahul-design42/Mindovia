import mongoose, { Schema, Document } from 'mongoose';

export interface IAuditLog extends Document {
  /** Empty for something a platform admin did that concerns no single institution. */
  institutionId?: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  action: string;
  targetId?: mongoose.Types.ObjectId;
  targetType?: string;
  details?: Record<string, any>;
  ipAddress?: string;
  timestamp: Date;
}

const AuditLogSchema: Schema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution' },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true },
  targetId: { type: Schema.Types.ObjectId },
  targetType: { type: String },
  details: { type: Object },
  ipAddress: { type: String },
  timestamp: { type: Date, default: Date.now }
});

AuditLogSchema.index({ institutionId: 1, timestamp: -1 });
AuditLogSchema.index({ action: 1, timestamp: -1 });

export default mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
