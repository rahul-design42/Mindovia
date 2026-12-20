import mongoose, { Schema, Document } from 'mongoose';

export interface IInstitutionJoinRequest extends Document {
  user: mongoose.Types.ObjectId;
  institution: mongoose.Types.ObjectId;
  role: 'Student' | 'Teacher';
  status: 'Pending' | 'Approved' | 'Rejected';
  submittedData?: Record<string, string>;
  /** Asked with a class code: the class the student goes into once they are let in. */
  classId?: mongoose.Types.ObjectId;
  /** The institution being joined has said yes. */
  targetApproved: boolean;
  /** Institutions where a teacher already works. Each one has to say yes too. */
  consents: { institution: mongoose.Types.ObjectId; status: 'Pending' | 'Approved' | 'Rejected'; decidedAt?: Date }[];
  createdAt: Date;
  updatedAt: Date;
}

const InstitutionJoinRequestSchema: Schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  institution: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  role: { type: String, enum: ['Student', 'Teacher'], required: true },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
  submittedData: { type: Map, of: String },
  classId: { type: Schema.Types.ObjectId, ref: 'Class' },
  targetApproved: { type: Boolean, default: false },
  consents: [{
    _id: false,
    institution: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
    status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
    decidedAt: { type: Date }
  }]
}, { timestamps: true });

// One open request per person and institution, however often the button is pressed.
InstitutionJoinRequestSchema.index({ user: 1, institution: 1 }, { unique: true, partialFilterExpression: { status: 'Pending' } });
InstitutionJoinRequestSchema.index({ user: 1, status: 1 });
InstitutionJoinRequestSchema.index({ institution: 1, status: 1, createdAt: 1 });
InstitutionJoinRequestSchema.index({ 'consents.institution': 1, status: 1 });

export default mongoose.models.InstitutionJoinRequest || mongoose.model<IInstitutionJoinRequest>('InstitutionJoinRequest', InstitutionJoinRequestSchema);
