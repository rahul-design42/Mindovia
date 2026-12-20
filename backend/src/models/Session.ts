import mongoose, { Schema, Document } from 'mongoose';

/** One signed-in device. Deleting the document signs that device out at once. */
export interface ISession extends Document {
  userId: mongoose.Types.ObjectId;
  device: string;
  /** Where to reach this phone when the app is closed (an Expo push token). */
  pushToken?: string;
  lastUsedAt: Date;
  expiresAt: Date;
  createdAt: Date;
}

const SessionSchema: Schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  device: { type: String, default: 'Unknown device' },
  pushToken: { type: String },
  lastUsedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true }
}, { timestamps: true });

SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
SessionSchema.index({ pushToken: 1 }, { sparse: true });

export default mongoose.model<ISession>('Session', SessionSchema);
