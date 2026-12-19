import mongoose, { Schema, Document } from 'mongoose';

export type CodePurpose = 'verify' | 'reset';

/** The one current code for a user and purpose. Only a keyed hash of the code is stored. */
export interface IEmailCode extends Document {
  userId: mongoose.Types.ObjectId;
  purpose: CodePurpose;
  email: string;
  codeHash: string;
  attempts: number;
  sentAt: Date;
  windowStart: Date;
  sentInWindow: number;
  expiresAt: Date;
  deleteAt: Date;
}

const EmailCodeSchema: Schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  purpose: { type: String, enum: ['verify', 'reset'], required: true },
  email: { type: String, required: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  sentAt: { type: Date, required: true },
  windowStart: { type: Date, required: true },
  sentInWindow: { type: Number, default: 1 },
  expiresAt: { type: Date, required: true },
  deleteAt: { type: Date, required: true }
});

EmailCodeSchema.index({ userId: 1, purpose: 1 }, { unique: true });
EmailCodeSchema.index({ deleteAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model<IEmailCode>('EmailCode', EmailCodeSchema);
