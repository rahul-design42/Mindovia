import mongoose, { Schema, Document } from 'mongoose';

export interface IAcademicCalendar extends Document {
  institutionId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  eventType: 'Holiday' | 'Exam' | 'Notice' | 'Workshop' | 'Lecture' | 'Deadline';
  date: Date;
  endDate?: Date;
  visibility: 'Institution-wide' | 'Teachers-only' | 'Students-only' | 'Specific-Classes' | 'Specific-Subjects';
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
    enum: ['Holiday', 'Exam', 'Notice', 'Workshop', 'Lecture', 'Deadline'],
    required: true
  },
  date: { type: Date, required: true },
  endDate: { type: Date },
  visibility: {
    type: String,
    enum: ['Institution-wide', 'Teachers-only', 'Students-only', 'Specific-Classes', 'Specific-Subjects'],
    default: 'Institution-wide'
  },
  targetClasses: [{ type: Schema.Types.ObjectId, ref: 'Class' }],
  targetSubjects: [{ type: Schema.Types.ObjectId, ref: 'Subject' }],
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

AcademicCalendarSchema.index({ institutionId: 1, date: 1 });

export default mongoose.models.AcademicCalendar || mongoose.model<IAcademicCalendar>('AcademicCalendar', AcademicCalendarSchema);
