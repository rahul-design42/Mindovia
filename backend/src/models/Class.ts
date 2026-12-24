import mongoose, { Schema, Document } from 'mongoose';

export interface IClass extends Document {
  name: string;
  description?: string;
  academicYear?: string;
  section?: string;
  inviteLink: string;
  classCode?: string;
  /**
   * How a student gets in. closed: staff add them. code: with the class code (which also works for
   * someone not yet in the institution). open: any student of the institution joins with a tap.
   */
  joining: 'closed' | 'code' | 'open';
  /** How attendance is taken for this class: once for the complete class, or per subject. */
  attendanceBy?: 'class' | 'subject';
  /** Per-class minimum attendance percentage (overrides institution default). */
  minAttendance?: number;
  institutionId: mongoose.Types.ObjectId;
  teacherId: mongoose.Types.ObjectId;
  students: mongoose.Types.ObjectId[];
  /** Students added by name only (no Mindoviaa account required). */
  guestStudents?: mongoose.Types.DocumentArray<{ _id: mongoose.Types.ObjectId; name: string }>;
  /** What is taught in the class, each by one teacher. Optional: a class with one teacher needs none. */
  subjects: mongoose.Types.DocumentArray<{
    _id: mongoose.Types.ObjectId;
    name: string;
    teacherId: mongoose.Types.ObjectId;
    /** core: every student in the class takes it (school). elective: only `students` take it (college/optional). */
    mode?: 'core' | 'elective';
    students?: mongoose.Types.ObjectId[];
    /** Up to 2 students assigned by the teacher/owner to take attendance for this subject. */
    attendanceDelegates?: mongoose.Types.ObjectId[];
    /** Per-subject minimum attendance percentage (overrides class/institution default). */
    minAttendance?: number;
  }>;
  /** Class timetable: Mon-Sat working days and Sun holiday by default. */
  timetable?: {
    periods: string[];
    days: {
      day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
      holiday: boolean;
      cells: string[];
    }[];
    merges?: { row: number; col: number; rowSpan: number; colSpan: number }[];
    colors?: Record<string, string>;
  };
  createdAt: Date;
  updatedAt: Date;
}

const ClassSchema: Schema = new Schema({
  name: { type: String, required: true },
  description: { type: String },
  academicYear: { type: String },
  section: { type: String },
  inviteLink: { type: String, required: true, unique: true },
  classCode: { type: String, index: true },
  joining: { type: String, enum: ['closed', 'code', 'open'], default: 'closed' },
  attendanceBy: { type: String, enum: ['class', 'subject'] },
  minAttendance: { type: Number, min: 0, max: 100 },
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  teacherId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  students: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  guestStudents: [{
    name: { type: String, required: true, trim: true }
  }],
  subjects: [{
    name: { type: String, required: true },
    teacherId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    mode: { type: String, enum: ['core', 'elective'], default: 'core' },
    students: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    attendanceDelegates: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    minAttendance: { type: Number, min: 0, max: 100 }
  }],
  timetable: {
    periods: [{ type: String, trim: true }],
    days: [{
      _id: false,
      day: { type: String, enum: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], required: true },
      holiday: { type: Boolean, default: false },
      cells: [{ type: String, trim: true }]
    }],
    merges: [{
      _id: false,
      row: { type: Number, required: true },
      col: { type: Number, required: true },
      rowSpan: { type: Number, required: true },
      colSpan: { type: Number, required: true }
    }],
    colors: { type: Map, of: String, default: undefined }
  }
}, { timestamps: true });

ClassSchema.index({ institutionId: 1, name: 1 });
ClassSchema.index({ students: 1 });
ClassSchema.index({ teacherId: 1 });
ClassSchema.index({ 'subjects.teacherId': 1 });

export default mongoose.model<IClass>('Class', ClassSchema);
