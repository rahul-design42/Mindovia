import mongoose, { Schema, Document } from 'mongoose';

export interface ISubject extends Document {
  name: string;
  icon: string;
  color: string;
  institutionId?: mongoose.Types.ObjectId;
}

const SubjectSchema: Schema = new Schema({
  name: { type: String, required: true },
  icon: { type: String },
  color: { type: String },
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution' }
}, { timestamps: true });

export default mongoose.model<ISubject>('Subject', SubjectSchema);
