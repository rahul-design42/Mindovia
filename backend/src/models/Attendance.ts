import mongoose, { Schema, Document } from 'mongoose';

/** P present, A absent, L late, E on leave. */
export type Mark = 'P' | 'A' | 'L' | 'E';

/**
 * Attendance of one class on one day: for the whole day (`subjectId` null), or for one of its subjects.
 * It holds everyone who was in the class then, so somebody who joins later is not counted for days before.
 */
export interface IAttendance extends Document {
  institutionId: mongoose.Types.ObjectId;
  classId: mongoose.Types.ObjectId;
  /** 'YYYY-MM-DD', in India. */
  day: string;
  subjectId: mongoose.Types.ObjectId | null;
  /** The subject's name on that day. */
  subject: string;
  marks: { studentId: mongoose.Types.ObjectId; mark: Mark }[];
  takenBy: mongoose.Types.ObjectId;
  takenAt: Date;
  /** Every correction: who, when, and from what to what. */
  changes: { by: mongoose.Types.ObjectId; at: Date; studentId: mongoose.Types.ObjectId; from: Mark | ''; to: Mark }[];
  /** Goes up with every save, so that two people cannot overwrite each other unseen. */
  rev: number;
}

const MARKS = ['P', 'A', 'L', 'E'];
const AttendanceSchema: Schema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true },
  day: { type: String, required: true },
  subjectId: { type: Schema.Types.ObjectId, default: null },
  subject: { type: String, default: '' },
  marks: [new Schema({ studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true }, mark: { type: String, enum: MARKS, required: true } }, { _id: false })],
  takenBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  takenAt: { type: Date, required: true },
  changes: [new Schema({
    by: { type: Schema.Types.ObjectId, ref: 'User' }, at: Date, studentId: { type: Schema.Types.ObjectId, ref: 'User' },
    from: { type: String, default: '' }, to: { type: String, enum: MARKS }
  }, { _id: false })],
  rev: { type: Number, default: 1 }
}, { timestamps: true });
AttendanceSchema.index({ classId: 1, day: 1, subjectId: 1 }, { unique: true });
AttendanceSchema.index({ institutionId: 1, 'marks.studentId': 1, day: 1 });

export default mongoose.models.Attendance || mongoose.model<IAttendance>('Attendance', AttendanceSchema);
