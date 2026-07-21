import mongoose, { Schema, Document } from 'mongoose';

export interface IContact extends Document {
  userOne: mongoose.Types.ObjectId;
  userTwo: mongoose.Types.ObjectId;
  createdAt: Date;
}

const ContactSchema: Schema = new Schema({
  userOne: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  userTwo: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

ContactSchema.index({ userOne: 1, userTwo: 1 }, { unique: true });

export default mongoose.models.Contact || mongoose.model<IContact>('Contact', ContactSchema);
