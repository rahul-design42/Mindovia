import mongoose, { Schema, Document } from 'mongoose';

export interface IClassMember extends Document {
  classId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  institutionId: mongoose.Types.ObjectId;
  role: 'Student' | 'Teacher';
  joinedAt: Date;
  assignedBy?: mongoose.Types.ObjectId;
  assignmentRuleId?: mongoose.Types.ObjectId;
  status: 'Active' | 'Suspended' | 'Dropped';
}

const ClassMemberSchema: Schema = new Schema({
  classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  role: { type: String, enum: ['Student', 'Teacher'], required: true },
  joinedAt: { type: Date, default: Date.now },
  assignedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  assignmentRuleId: { type: Schema.Types.ObjectId, ref: 'ClassAssignmentRule' },
  status: { type: String, enum: ['Active', 'Suspended', 'Dropped'], default: 'Active' }
}, { timestamps: true });

ClassMemberSchema.index({ classId: 1, userId: 1 }, { unique: true });
ClassMemberSchema.index({ institutionId: 1, role: 1 });
ClassMemberSchema.index({ userId: 1 });

export default mongoose.models.ClassMember || mongoose.model<IClassMember>('ClassMember', ClassMemberSchema);
