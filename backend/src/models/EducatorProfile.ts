import mongoose, { Schema, Document } from 'mongoose';

export interface IQualification {
  degree: string;
  institution: string;
  year?: string;
}

export interface IExperience {
  organization: string;
  role: string;
  startYear: string;
  endYear?: string;
  isCurrent: boolean;
  description?: string;
}

export interface IAchievement {
  title: string;
  description?: string;
  year?: string;
}

export interface IResearchPaper {
  title: string;
  date: string;
  link?: string;
}

export interface IEducatorProfile extends Document {
  userId: mongoose.Types.ObjectId;
  professionalName: string;
  title: string;
  tagline?: string;
  profileImage?: string;
  coverImage?: string;
  biography?: string;
  qualifications: IQualification[];
  experiences: IExperience[];
  subjects: string[]; // Just string tags for now, or could be ObjectId if there's a Subject model
  expertise: string[];
  languages: string[];
  achievements: IAchievement[];
  researchPapers: IResearchPaper[];
  links: {
    linkedin?: string;
    github?: string;
    website?: string;
    researchgate?: string;
    portfolio?: string;
    youtube?: string;
  };
  contactPreferences: {
    showProfessionalEmail: boolean;
    showInstitutionEmail: boolean;
    showWebsite: boolean;
    showLinkedin: boolean;
    showGithub: boolean;
    showPortfolio: boolean;
    showOfficeHours: boolean;
  };
  visibility: 'Public' | 'Institution Members Only' | 'My Students Only' | 'Private';
  createdAt: Date;
  updatedAt: Date;
}

const EducatorProfileSchema: Schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  professionalName: { type: String, required: true },
  title: { type: String, required: true },
  tagline: { type: String },
  profileImage: { type: String },
  coverImage: { type: String },
  biography: { type: String },
  qualifications: [{
    degree: { type: String, required: true },
    institution: { type: String, required: true },
    year: { type: String }
  }],
  experiences: [{
    organization: { type: String, required: true },
    role: { type: String, required: true },
    startYear: { type: String, required: true },
    endYear: { type: String },
    isCurrent: { type: Boolean, default: false },
    description: { type: String }
  }],
  subjects: [{ type: String }],
  expertise: [{ type: String }],
  languages: [{ type: String }],
  achievements: [{
    title: { type: String, required: true },
    description: { type: String },
    year: { type: String }
  }],
  researchPapers: [{
    title: { type: String, required: true },
    date: { type: String, required: true },
    link: { type: String }
  }],
  links: {
    linkedin: { type: String },
    github: { type: String },
    website: { type: String },
    researchgate: { type: String },
    portfolio: { type: String },
    youtube: { type: String }
  },
  contactPreferences: {
    showProfessionalEmail: { type: Boolean, default: false },
    showInstitutionEmail: { type: Boolean, default: false },
    showWebsite: { type: Boolean, default: false },
    showLinkedin: { type: Boolean, default: false },
    showGithub: { type: Boolean, default: false },
    showPortfolio: { type: Boolean, default: false },
    showOfficeHours: { type: Boolean, default: false }
  },
  visibility: { 
    type: String, 
    enum: ['Public', 'Institution Members Only', 'My Students Only', 'Private'], 
    default: 'Public' 
  }
}, { timestamps: true });

export default mongoose.models.EducatorProfile || mongoose.model<IEducatorProfile>('EducatorProfile', EducatorProfileSchema);
