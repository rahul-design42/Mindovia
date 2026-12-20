import mongoose, { Schema, Document } from 'mongoose';

export interface IInstitutionMember extends Document {
  institutionId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: 'Owner' | 'Institution Admin' | 'Teacher' | 'Student';
  status: 'Active' | 'Pending' | 'Suspended' | 'Removed';
  /** A role the institution made (Institution.roles), for a teacher. Empty: the plain role above. */
  roleId?: mongoose.Types.ObjectId;
  joinedAt: Date;
  invitedBy?: mongoose.Types.ObjectId;
  permissions?: Record<string, boolean>;
  createdAt: Date;
  updatedAt: Date;
}

const InstitutionMemberSchema: Schema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  role: { 
    type: String, 
    enum: ['Owner', 'Institution Admin', 'Teacher', 'Student'], 
    required: true 
  },
  status: {
    type: String,
    enum: ['Active', 'Pending', 'Suspended', 'Removed'],
    default: 'Active'
  },
  roleId: { type: Schema.Types.ObjectId },
  joinedAt: { type: Date, default: Date.now },
  invitedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  permissions: { type: Object }
}, { timestamps: true });

// A user can only have one membership per institution
InstitutionMemberSchema.index({ institutionId: 1, userId: 1 }, { unique: true });

InstitutionMemberSchema.index({ userId: 1, status: 1 });

export default mongoose.models.InstitutionMember || mongoose.model<IInstitutionMember>('InstitutionMember', InstitutionMemberSchema);
