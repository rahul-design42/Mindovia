import mongoose, { Schema, Document } from 'mongoose';

export interface IQuestion extends Document {
  examId?: mongoose.Types.ObjectId;
  sectionId?: mongoose.Types.ObjectId;
  subsectionId?: mongoose.Types.ObjectId;
  order?: number;
  questionId: string;
  questionNumber: number;
  questionType: 'SINGLE_CORRECT' | 'MULTIPLE_CORRECT' | 'DESCRIPTIVE';
  examType: string;
  paperType: string;
  year: number;
  subject: string;
  topic?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  questionText: string;
  /** Letter → text, A onwards. The exam engine allows 2 to 8. */
  options?: Record<string, string>;
  correctAnswer?: string; // used for MCQ, MULTIPLE_CORRECT (as comma separated or JSON array), INTEGER
  expectedKeywords?: string[]; // for SHORT_ANSWER
  modelAnswer?: string; // for DESCRIPTIVE
  evaluationType?: 'AUTO' | 'MANUAL' | 'AI';
  supportsImage?: boolean; // true if DESCRIPTIVE allows photos
  explanation?: string;
  wordLimit?: number;
  marks?: number;
  negativeMarks?: number;
  confidenceScore?: number;
  status: 'draft' | 'pending_review' | 'approved' | 'published' | 'rejected';
  createdAt: Date;
  updatedAt: Date;
}

const QuestionSchema: Schema = new Schema({
  examId: { type: Schema.Types.ObjectId, ref: 'Exam' },
  sectionId: { type: Schema.Types.ObjectId, ref: 'Section' },
  subsectionId: { type: Schema.Types.ObjectId, ref: 'Subsection' },
  order: { type: Number, default: 0 },
  questionId: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  questionNumber: { type: Number, default: 0 },
  questionType: { type: String, required: true, enum: ['SINGLE_CORRECT', 'MULTIPLE_CORRECT', 'DESCRIPTIVE'], default: 'SINGLE_CORRECT' },
  examType: { type: String, default: 'General' },
  paperType: { type: String, default: 'General' },
  year: { type: Number, default: () => new Date().getFullYear() },
  subject: { type: String, default: 'Unclassified' },
  topic: { type: String },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'] },
  questionText: { type: String, required: true },
  options: { type: Schema.Types.Mixed },
  correctAnswer: { type: String },
  expectedKeywords: [{ type: String }],
  modelAnswer: { type: String },
  evaluationType: { type: String, enum: ['AUTO', 'MANUAL', 'AI'], default: 'AUTO' },
  supportsImage: { type: Boolean, default: false },
  explanation: { type: String },
  wordLimit: { type: Number },
  marks: { type: Number },
  negativeMarks: { type: Number },
  confidenceScore: { type: Number },
  status: { type: String, enum: ['draft', 'pending_review', 'approved', 'published', 'rejected'], default: 'draft' }
}, { timestamps: true });

QuestionSchema.index({ examType: 1, year: 1, subject: 1, status: 1 });

export default mongoose.models.Question || mongoose.model<IQuestion>('Question', QuestionSchema);
