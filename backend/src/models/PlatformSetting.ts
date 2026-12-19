import mongoose, { Schema, Document } from 'mongoose';

/** The switches platform admins hold. There is one document, with key "main". */
export interface IPlatformSetting extends Document {
  key: string;
  /** While on, only platform admins can use the app; everyone else sees `maintenanceMessage`. */
  maintenance: boolean;
  maintenanceMessage: string;
  /** Apps older than this are asked to update before going on. Empty: every version is accepted. */
  minVersion: string;
  /** Where "Update" takes people: the app's page in the store. */
  storeUrl: string;
  /** Shown to people who are suspended or need help. */
  supportEmail: string;
}

const PlatformSettingSchema: Schema = new Schema({
  key: { type: String, required: true, unique: true, default: 'main' },
  maintenance: { type: Boolean, default: false },
  maintenanceMessage: { type: String, default: '' },
  minVersion: { type: String, default: '' },
  storeUrl: { type: String, default: '' },
  supportEmail: { type: String, default: '' }
}, { timestamps: true });

export default mongoose.models.PlatformSetting || mongoose.model<IPlatformSetting>('PlatformSetting', PlatformSettingSchema);
