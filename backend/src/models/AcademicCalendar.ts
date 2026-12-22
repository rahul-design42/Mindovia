import mongoose, { Schema, Document } from 'mongoose';

export interface IAcademicCalendar extends Document {
  institutionId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  eventType: 'Holiday' | 'Exam' | 'Notice' | 'Workshop' | 'Lecture' | 'Deadline' | 'Birthday';
  date: Date;
  endDate?: Date;
  /** When true (e.g. Birthday), the event repeats every year on the same month & day. */
  recurringYearly?: boolean;
  visibility: 'Institution-wide' | 'Teachers-only' | 'Students-only' | 'Specific-Classes' | 'Specific-Subjects' | 'Personal';
  targetClasses?: mongoose.Types.ObjectId[];
  targetSubjects?: mongoose.Types.ObjectId[];
  createdBy: mongoose.Types.ObjectId;
}

const AcademicCalendarSchema: Schema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  title: { type: String, required: true },
  description: { type: String },
  eventType: { 
    type: String, 
    enum: ['Holiday', 'Exam', 'Notice', 'Workshop', 'Lecture', 'Deadline', 'Birthday'],
    required: true
  },
  date: { type: Date, required: true },
  endDate: { type: Date },
  recurringYearly: { type: Boolean, default: false },
  visibility: {
    type: String,
    enum: ['Institution-wide', 'Teachers-only', 'Students-only', 'Specific-Classes', 'Specific-Subjects', 'Personal'],
    default: 'Institution-wide'
  },
  targetClasses: [{ type: Schema.Types.ObjectId, ref: 'Class' }],
  targetSubjects: [{ type: Schema.Types.ObjectId, ref: 'Subject' }],
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

AcademicCalendarSchema.index({ institutionId: 1, date: 1 });

export default mongoose.models.AcademicCalendar || mongoose.model<IAcademicCalendar>('AcademicCalendar', AcademicCalendarSchema);
