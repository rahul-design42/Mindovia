import mongoose, { Schema, Document } from 'mongoose';
import { FileSchema, StoredFile } from './Material';

/** Work a teacher sets for a class, to be handed in by a day and time. */
export interface IHomework extends Document {
  institutionId: mongoose.Types.ObjectId;
  classId: mongoose.Types.ObjectId;
  title: string;
  instructions: string;
  /** One of the class's subjects, by name, or ''. */
  subject: string;
  dueAt: Date;
  /** 0 when the work is checked without marks. */
  maxMarks: number;
  file?: StoredFile;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const HomeworkSchema: Schema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
  title: { type: String, required: true },
  instructions: { type: String, default: '' },
  subject: { type: String, default: '' },
  dueAt: { type: Date, required: true },
  maxMarks: { type: Number, default: 0 },
  file: { type: FileSchema },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

/**
 * What one student handed in for one homework. A student may change it until it is checked.
 * `late` is fixed at the moment of handing in.
 */
export interface IHomeworkSubmission extends Document {
  homeworkId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  text: string;
  files: StoredFile[];
  submittedAt: Date;
  late: boolean;
  checked?: { marks: number | null; remark: string; by: mongoose.Types.ObjectId; at: Date };
}

const HomeworkSubmissionSchema: Schema = new Schema({
  homeworkId: { type: Schema.Types.ObjectId, ref: 'Homework', required: true },
  studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, default: '' },
  files: [FileSchema],
  submittedAt: { type: Date, required: true },
  late: { type: Boolean, default: false },
  checked: {
    type: new Schema({ marks: Number, remark: String, by: { type: Schema.Types.ObjectId, ref: 'User' }, at: Date }, { _id: false })
  }
}, { timestamps: true });
HomeworkSubmissionSchema.index({ homeworkId: 1, studentId: 1 }, { unique: true });

export const HomeworkSubmission = mongoose.models.HomeworkSubmission || mongoose.model<IHomeworkSubmission>('HomeworkSubmission', HomeworkSubmissionSchema);
HomeworkSchema.index({ institutionId: 1, createdBy: 1 });
HomeworkSchema.index({ 'file.url': 1 }, { sparse: true });
HomeworkSubmissionSchema.index({ studentId: 1 });

export default mongoose.models.Homework || mongoose.model<IHomework>('Homework', HomeworkSchema);
