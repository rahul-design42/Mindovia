import mongoose, { Schema, Document } from 'mongoose';

export type StoredPicture = { url: string; name: string; type: string; size: number };

export interface IQuestion extends Document {
  examId?: mongoose.Types.ObjectId;
  sectionId?: mongoose.Types.ObjectId;
  order?: number;
  questionId: string;
  questionNumber: number;
  questionType: 'SINGLE_CORRECT' | 'MULTIPLE_CORRECT' | 'NUMERIC' | 'DESCRIPTIVE';
  examType: string;
  paperType: string;
  year: number;
  subject: string;
  topic?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  questionText: string;
  /** Letter → text, A onwards. The exam engine allows 2 to 8. */
  options?: Record<string, string>;
  /** Letters, "A,C", or for NUMERIC one number or the two ends of a range (see marking.ts). */
  correctAnswer?: string;
  /** Further answers that are right too, each written like `correctAnswer`. Only in exams made from a past paper. */
  alsoAccepted?: string[];
  /** Pictures, private files at Cloudinary. An option can be a picture, a text or both. */
  image?: StoredPicture;
  optionImages?: Record<string, StoredPicture>;
  /** The addresses of all its pictures, to know when nothing uses one any more (a copied exam shares them). */
  files?: string[];
  passageId?: mongoose.Types.ObjectId;
  /** Several right answers: choosing only some of them gives a share of the marks. */
  partial?: boolean;
  expectedKeywords?: string[]; // for SHORT_ANSWER
  modelAnswer?: string; // for DESCRIPTIVE
  evaluationType?: 'AUTO' | 'MANUAL' | 'AI';
  supportsImage?: boolean; // true if DESCRIPTIVE allows photos
  explanation?: string;
  wordLimit?: number;
  marks?: number;
  negativeMarks?: number;
  confidenceScore?: number;
  /** Read from a PDF: what the teacher should look at. Cleared when the question is saved or marked as fine. */
  doubts?: string[];
  /** Found faulty after publishing: everyone gets its full marks, and it is left out of practice. */
  cancelled?: boolean;
  /** Corrections of the key after publishing: who, when, from what, to what. */
  keyChanges?: { by: mongoose.Types.ObjectId; at: Date; from: { correct: string; cancelled: boolean }; to: { correct: string; cancelled: boolean } }[];
  status: 'draft' | 'pending_review' | 'approved' | 'published' | 'rejected';
  createdAt: Date;
  updatedAt: Date;
}

const QuestionSchema: Schema = new Schema({
  examId: { type: Schema.Types.ObjectId, ref: 'Exam' },
  sectionId: { type: Schema.Types.ObjectId, ref: 'Section' },
  order: { type: Number, default: 0 },
  questionId: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  questionNumber: { type: Number, default: 0 },
  questionType: { type: String, required: true, enum: ['SINGLE_CORRECT', 'MULTIPLE_CORRECT', 'NUMERIC', 'DESCRIPTIVE'], default: 'SINGLE_CORRECT' },
  examType: { type: String, default: 'General' },
  paperType: { type: String, default: 'General' },
  year: { type: Number, default: () => new Date().getFullYear() },
  subject: { type: String, default: 'Unclassified' },
  topic: { type: String },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'] },
  questionText: { type: String, default: '' },
  options: { type: Schema.Types.Mixed },
  correctAnswer: { type: String },
  alsoAccepted: { type: [String], default: undefined },
  image: { type: Schema.Types.Mixed },
  optionImages: { type: Schema.Types.Mixed },
  files: { type: [String], default: undefined, index: true },
  passageId: { type: Schema.Types.ObjectId, ref: 'Passage' },
  partial: { type: Boolean },
  expectedKeywords: [{ type: String }],
  modelAnswer: { type: String },
  evaluationType: { type: String, enum: ['AUTO', 'MANUAL', 'AI'], default: 'AUTO' },
  supportsImage: { type: Boolean, default: false },
  explanation: { type: String },
  wordLimit: { type: Number },
  marks: { type: Number },
  negativeMarks: { type: Number },
  confidenceScore: { type: Number },
  doubts: { type: [String], default: undefined },
  cancelled: { type: Boolean },
  keyChanges: {
    type: [new Schema({ by: { type: Schema.Types.ObjectId, ref: 'User' }, at: Date, from: { correct: String, cancelled: Boolean }, to: { correct: String, cancelled: Boolean } }, { _id: false })],
    default: undefined
  },
  status: { type: String, enum: ['draft', 'pending_review', 'approved', 'published', 'rejected'], default: 'draft' }
}, { timestamps: true });

QuestionSchema.index({ examId: 1, sectionId: 1, order: 1 });
QuestionSchema.index({ examType: 1, year: 1, subject: 1, status: 1 });

export default mongoose.models.Question || mongoose.model<IQuestion>('Question', QuestionSchema);
