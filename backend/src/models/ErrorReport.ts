import mongoose, { Schema, Document } from 'mongoose';

/**
 * Something that went wrong, in the app on someone's device or on the server. The same error is kept once and
 * counted (`fingerprint` tells two apart), so a thousand phones hitting one bug make one line, not a thousand.
 */
export interface IErrorReport extends Document {
  fingerprint: string;
  source: 'app' | 'server';
  message: string;
  stack: string;
  /** The screen in the app, or the address on the server. */
  where: string;
  platform: string;
  version: string;
  count: number;
  /** How many different people met it (counted up to a limit). */
  users: mongoose.Types.ObjectId[];
  status: 'open' | 'fixed';
  firstAt: Date;
  lastAt: Date;
}

const ErrorReportSchema: Schema = new Schema({
  fingerprint: { type: String, required: true, unique: true },
  source: { type: String, enum: ['app', 'server'], required: true },
  message: { type: String, required: true },
  stack: { type: String, default: '' },
  where: { type: String, default: '' },
  platform: { type: String, default: '' },
  version: { type: String, default: '' },
  count: { type: Number, default: 1 },
  users: [{ type: Schema.Types.ObjectId }],
  status: { type: String, enum: ['open', 'fixed'], default: 'open' },
  firstAt: { type: Date, default: Date.now },
  lastAt: { type: Date, default: Date.now }
});
ErrorReportSchema.index({ status: 1, lastAt: -1 });
// Forgotten 60 days after it last happened.
ErrorReportSchema.index({ lastAt: 1 }, { expireAfterSeconds: 60 * 86400 });

export default mongoose.models.ErrorReport || mongoose.model<IErrorReport>('ErrorReport', ErrorReportSchema);
