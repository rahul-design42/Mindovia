import mongoose, { Schema, Document } from 'mongoose';

export interface IGroup extends Document {
  name: string;
  description?: string;
  avatar?: string;
  owner: mongoose.Types.ObjectId;
  admins: mongoose.Types.ObjectId[];
  members: mongoose.Types.ObjectId[];
  inviteCode?: string;
  inviteLink: string;
  privacy: 'Public' | 'Private' | 'Invite Only';
  institutionId?: mongoose.Types.ObjectId;
  classId?: mongoose.Types.ObjectId;
  examFocus?: string;
  targetYear?: string;
  joinRequests: mongoose.Types.ObjectId[];
  archivedBy: mongoose.Types.ObjectId[];
  pinnedBy: mongoose.Types.ObjectId[];
  mutedBy: { userId: mongoose.Types.ObjectId, until: Date | null }[];
  onlyAdminsCanMessage: boolean;
  onlyAdminsCanEditInfo: boolean;
  onlyAdminsCanInvite: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const GroupSchema: Schema = new Schema({
  name: { type: String, required: true },
  description: { type: String },
  avatar: { type: String },
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  admins: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  inviteCode: { type: String },
  inviteLink: { type: String, unique: true },
  privacy: { type: String, enum: ['Public', 'Private', 'Invite Only'], default: 'Public' },
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution' },
  classId: { type: Schema.Types.ObjectId, ref: 'Class' },
  examFocus: { type: String },
  targetYear: { type: String },
  joinRequests: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  archivedBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  pinnedBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  mutedBy: [{ 
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    until: { type: Date }
  }],
  onlyAdminsCanMessage: { type: Boolean, default: false },
  onlyAdminsCanEditInfo: { type: Boolean, default: false },
  onlyAdminsCanInvite: { type: Boolean, default: false }
}, { timestamps: true });

export default mongoose.models.Group || mongoose.model<IGroup>('Group', GroupSchema);
