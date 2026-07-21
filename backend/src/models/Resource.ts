import mongoose, { Schema, Document } from 'mongoose';

export interface IResource extends Document {
  title: string;
  description?: string;
  resourceType: 'Lecture' | 'Video' | 'PDF' | 'Assignment' | 'Test' | 'Quiz' | 'External Link' | 'Image' | 'Folder' | 'Document';
  subjectId?: mongoose.Types.ObjectId;
  classId?: mongoose.Types.ObjectId;
  institutionId?: mongoose.Types.ObjectId;
  teacherId?: mongoose.Types.ObjectId;
  url?: string;
  // Specific to Tests / Quizzes
  difficulty?: string;
  questionCount?: number;
  duration?: number;
  isLive?: boolean;
  liveDate?: Date;
  status?: string;
  // Specific to Assignments
  deadline?: Date;
  attachments?: string[];
  createdAt: Date;
  updatedAt: Date;
}

const ResourceSchema: Schema = new Schema({
  title: { type: String, required: true },
  description: { type: String },
  resourceType: { 
    type: String, 
    required: true,
    enum: ['Lecture', 'Video', 'PDF', 'Assignment', 'Test', 'Quiz', 'External Link', 'Image', 'Folder', 'Document']
  },
  subjectId: { type: Schema.Types.ObjectId, ref: 'Subject' },
  classId: { type: Schema.Types.ObjectId, ref: 'Class' },
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution' },
  teacherId: { type: Schema.Types.ObjectId, ref: 'User' },
  url: { type: String },
  
  // Test specific fields
  difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
  questionCount: { type: Number },
  duration: { type: Number },
  isLive: { type: Boolean, default: false },
  liveDate: { type: Date },
  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'published' },
  
  // Assignment specific fields
  deadline: { type: Date },
  attachments: [{ type: String }]
}, { timestamps: true });

export default mongoose.models.Resource || mongoose.model<IResource>('Resource', ResourceSchema);
