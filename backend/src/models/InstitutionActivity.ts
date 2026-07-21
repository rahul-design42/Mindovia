import mongoose, { Schema, Document } from 'mongoose';

export interface IInstitutionActivity extends Document {
  institutionId: mongoose.Types.ObjectId;
  type: string;
  description: string;
  userId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InstitutionActivitySchema: Schema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  type: { type: String, required: true }, // e.g., 'Teacher Joined', 'Class Created'
  description: { type: String, required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

export default mongoose.models.InstitutionActivity || mongoose.model<IInstitutionActivity>('InstitutionActivity', InstitutionActivitySchema);
