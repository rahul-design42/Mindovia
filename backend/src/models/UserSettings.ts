import mongoose, { Schema, Document } from 'mongoose';

export interface IUserSettings extends Document {
  userId: mongoose.Types.ObjectId;
  notificationsEnabled: boolean;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  previewEnabled: boolean;
  privacyOnlineStatus: 'everyone' | 'contacts' | 'nobody';
  privacyLastSeen: 'everyone' | 'contacts' | 'nobody';
  privacyMessageMe: 'everyone' | 'contacts' | 'nobody';
  privacyAddGroups: 'everyone' | 'contacts' | 'nobody';
  readReceipts: boolean;
  typingIndicators: boolean;
}

const UserSettingsSchema: Schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  notificationsEnabled: { type: Boolean, default: true },
  soundEnabled: { type: Boolean, default: true },
  vibrationEnabled: { type: Boolean, default: true },
  previewEnabled: { type: Boolean, default: true },
  privacyOnlineStatus: { type: String, enum: ['everyone', 'contacts', 'nobody'], default: 'everyone' },
  privacyLastSeen: { type: String, enum: ['everyone', 'contacts', 'nobody'], default: 'everyone' },
  privacyMessageMe: { type: String, enum: ['everyone', 'contacts', 'nobody'], default: 'everyone' },
  privacyAddGroups: { type: String, enum: ['everyone', 'contacts', 'nobody'], default: 'everyone' },
  readReceipts: { type: Boolean, default: true },
  typingIndicators: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.models.UserSettings || mongoose.model<IUserSettings>('UserSettings', UserSettingsSchema);
