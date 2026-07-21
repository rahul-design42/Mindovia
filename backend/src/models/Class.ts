import mongoose, { Schema, Document } from 'mongoose';

export interface IClass extends Document {
  name: string;
  description?: string;
  academicYear?: string;
  section?: string;
  inviteLink: string;
  classCode?: string;
  institutionId: mongoose.Types.ObjectId;
  teacherId: mongoose.Types.ObjectId;
  students: mongoose.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const ClassSchema: Schema = new Schema({
  name: { type: String, required: true },
  description: { type: String },
  academicYear: { type: String },
  section: { type: String },
  inviteLink: { type: String, required: true, unique: true },
  classCode: { type: String },
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  teacherId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  students: [{ type: Schema.Types.ObjectId, ref: 'User' }]
}, { timestamps: true });

export default mongoose.model<IClass>('Class', ClassSchema);
