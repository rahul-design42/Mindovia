import mongoose, { Schema, Document } from 'mongoose';

export interface IImportSession extends Document {
  ownerId: mongoose.Types.ObjectId;
  institutionId?: mongoose.Types.ObjectId;
  fileHash: string;
  originalFileName: string;
  fileSize: number;
  mimeType: string;
  localFilePath: string;
  status: 'UPLOAD_PENDING' | 'UPLOADED' | 'FAILED' | 'CANCELLED' | 'PHASE_2_COMPLETE' | 'PHASE_3_COMPLETE' | 'PHASE_4_COMPLETE' | 'PHASE_5_COMPLETE' | 'PHASE_6_COMPLETE' | 'PHASE_7_COMPLETE' | 'PHASE_8_COMPLETE' | 'PHASE_9_COMPLETE' | 'PHASE_10_COMPLETE' | 'PHASE_11_COMPLETE' | 'PHASE_12_COMPLETE';
  metadata: {
    examTitle?: string;
    examType?: string;
    durationMinutes?: number;
    
    // Phase 2 Analysis Data
    totalPages?: number;
    isScanned?: boolean;
    isEncrypted?: boolean;
    readabilityScore?: number;
    pdfVersion?: string;
    producer?: string;
    detectedLanguage?: 'English' | 'Hindi' | 'Bilingual' | 'Unknown';

    // Phase 3 & 4 & 5 Extraction Data
    extractedData?: Array<{
        pageNumber: number;
        rawText: string;
        cleanedText?: string;
        isOcr: boolean;
        detectedLanguage?: 'English' | 'Hindi' | 'Bilingual' | 'Unknown';
    }>;

    // Phase 6 Boundary Detection Data
    questionBlocks?: Array<{
        blockId: string;
        rawText: string;
        startPage: number;
        endPage: number;
    }>;

    // Phase 7 Parsing Data
    parsedQuestions?: Array<{
        questionId: string;
        sourceBlockId: string;
        questionText: string;
        options: string[];
        answerKey?: string;
        explanation?: string;
        subject?: string;
    }>;

    // Phase 9 Final JSON Output
    finalQuestions?: Array<any>;

    // Phase 10 Validation Engine Data
    validationReport?: {
        totalErrors: number;
        totalWarnings: number;
        issues: Array<{
            questionNumber: number;
            type: 'error' | 'warning';
            message: string;
        }>;
    };
  };
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ImportSessionSchema = new Schema({
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution' },
  fileHash: { type: String, required: true },
  originalFileName: { type: String, required: true },
  fileSize: { type: Number, required: true },
  mimeType: { type: String, required: true },
  localFilePath: { type: String, required: true },
  status: { 
    type: String, 
    enum: ['UPLOAD_PENDING', 'UPLOADED', 'FAILED', 'CANCELLED', 'PHASE_2_COMPLETE', 'PHASE_3_COMPLETE', 'PHASE_4_COMPLETE', 'PHASE_5_COMPLETE', 'PHASE_6_COMPLETE', 'PHASE_7_COMPLETE', 'PHASE_8_COMPLETE', 'PHASE_9_COMPLETE', 'PHASE_10_COMPLETE', 'PHASE_11_COMPLETE', 'PHASE_12_COMPLETE'], 
    default: 'UPLOADED' 
  },
  metadata: {
    examTitle: String,
    examType: String,
    durationMinutes: Number,
    
    // Phase 2 Analysis Data
    totalPages: Number,
    isScanned: Boolean,
    isEncrypted: Boolean,
    readabilityScore: Number,
    pdfVersion: String,
    producer: String,
    detectedLanguage: { type: String, enum: ['English', 'Hindi', 'Bilingual', 'Unknown'] },
    
    // Phase 3 & 4 & 5 Extraction Data
    extractedData: [{
        pageNumber: Number,
        rawText: String,
        cleanedText: String,
        isOcr: Boolean,
        detectedLanguage: String
    }],

    // Phase 6 Boundary Detection Data
    questionBlocks: [{
        blockId: String,
        rawText: String,
        startPage: Number,
        endPage: Number
    }],

    // Phase 7 Parsing Data
    parsedQuestions: [{
        questionId: String,
        sourceBlockId: String,
        questionText: String,
        options: [String],
        answerKey: String,
        explanation: String,
        startPage: Number,
        subject: String
    }],

    // Phase 9 Final JSON Output
    finalQuestions: [Schema.Types.Mixed],

    // Phase 10 Validation Engine Data
    validationReport: {
        totalErrors: Number,
        totalWarnings: Number,
        issues: [{
            questionNumber: Number,
            type: { type: String }, // Fix Mongoose reserved word collision
            message: String
        }]
    }
  },
  errorMessage: String,
}, { timestamps: true });

// Prevent duplicate active uploads of the exact same file
ImportSessionSchema.index({ ownerId: 1, fileHash: 1, status: 1 });

export default mongoose.models.ImportSession || mongoose.model<IImportSession>('ImportSession', ImportSessionSchema);
