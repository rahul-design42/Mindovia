import mongoose, { Schema, Document } from 'mongoose';

export interface IInstitutionJoinRequest extends Document {
  user: mongoose.Types.ObjectId;
  institution: mongoose.Types.ObjectId;
  role: 'Student' | 'Teacher';
  status: 'Pending' | 'Approved' | 'Rejected';
  submittedData?: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

const InstitutionJoinRequestSchema: Schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  institution: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  role: { type: String, enum: ['Student', 'Teacher'], required: true },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
  submittedData: { type: Map, of: String }
}, { timestamps: true });

export default mongoose.models.InstitutionJoinRequest || mongoose.model<IInstitutionJoinRequest>('InstitutionJoinRequest', InstitutionJoinRequestSchema);
