import mongoose, { Schema, Document } from 'mongoose';

export interface IClassAssignmentRule extends Document {
  institutionId: mongoose.Types.ObjectId;
  targetClassId: mongoose.Types.ObjectId;
  role: 'Student' | 'Teacher';
  name: string;
  conditions: {
    field: string;
    operator: 'equals' | 'not_equals' | 'contains' | 'between' | 'in';
    value: any;
  }[];
  isActive: boolean;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ClassAssignmentRuleSchema: Schema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  targetClassId: { type: Schema.Types.ObjectId, ref: 'Class', required: true },
  role: { type: String, enum: ['Student', 'Teacher'], required: true },
  name: { type: String, required: true },
  conditions: [{
    field: { type: String, required: true },
    operator: { type: String, enum: ['equals', 'not_equals', 'contains', 'between', 'in'], required: true },
    value: { type: Schema.Types.Mixed, required: true }
  }],
  isActive: { type: Boolean, default: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

ClassAssignmentRuleSchema.index({ institutionId: 1, targetClassId: 1 });

export default mongoose.models.ClassAssignmentRule || mongoose.model<IClassAssignmentRule>('ClassAssignmentRule', ClassAssignmentRuleSchema);
