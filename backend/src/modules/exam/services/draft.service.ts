import ExamDraft from '../models/ExamDraft';
import ApiError from '../../../utils/ApiError';
import mongoose from 'mongoose';

class DraftService {
  async createDraft(userId: string, data: any) {
    const draft = new ExamDraft({
      ownerId: userId,
      ...data,
      examData: data.examData || {
        schemaVersion: "1.0",
        exam: {
          title: data.title || "Untitled Exam",
          durationMinutes: data.durationMinutes || 120,
          totalMarks: data.totalMarks || 100,
          totalQuestions: 0,
          randomization: {
            sectionOrder: 'fixed',
            questionOrder: 'fixed'
          }
        },
        sections: []
      }
    });
    // Auto-calculate totals if examData is present
    if (draft.examData && draft.examData.sections) {
      let calcTotalQuestions = 0;
      let calcTotalMarks = 0;

      const processQuestions = (qs: any[]) => {
        if (!qs) return;
        calcTotalQuestions += qs.length;
        qs.forEach((q: any) => {
          calcTotalMarks += (Number(q.marks) || 0);
          // Security: Strip stored display numbers from being persisted
          if (q.questionNumber !== undefined) {
             delete q.questionNumber;
          }
        });
      };

      draft.examData.sections.forEach((sec: any) => {
        processQuestions(sec.questions);
        if (sec.subsections) {
          sec.subsections.forEach((sub: any) => {
            processQuestions(sub.questions);
          });
        }
      });

      if (!draft.examData.exam) draft.examData.exam = {};
      draft.examData.exam.totalQuestions = calcTotalQuestions;
      draft.examData.exam.totalMarks = calcTotalMarks;
      draft.totalMarks = calcTotalMarks;
      draft.markModified('examData');
    }

    await draft.save();
    return draft;
  }

  async getDraftsByUser(userId: string) {
    return await ExamDraft.find({ ownerId: userId }).sort({ updatedAt: -1 });
  }

  private async checkAccess(draft: any, userId: string) {
    if (draft.ownerId.toString() === userId.toString()) return true;
    if (draft.institutionId) {
      const InstitutionMember = mongoose.model('InstitutionMember');
      const member = await InstitutionMember.findOne({ institutionId: draft.institutionId, userId });
      if (member && (member.role === 'Owner' || member.role === 'Institution Admin')) {
        return true;
      }
    }
    return false;
  }

  async getDraftById(draftId: string, userId: string) {
    const draft = await ExamDraft.findById(draftId);
    if (!draft) throw new ApiError(404, 'Draft not found');
    
    const hasAccess = await this.checkAccess(draft, userId);
    if (!hasAccess) throw new ApiError(403, 'Unauthorized access to draft');
    
    return draft;
  }

  async updateDraft(draftId: string, userId: string, updateData: any) {
    const draft = await ExamDraft.findById(draftId);
    if (!draft) throw new ApiError(404, 'Draft not found');
    
    const hasAccess = await this.checkAccess(draft, userId);
    if (!hasAccess) throw new ApiError(403, 'Unauthorized access to draft');

    Object.assign(draft, updateData);

    // Auto-calculate totals if examData is present
    if (draft.examData && draft.examData.sections) {
      let calcTotalQuestions = 0;
      let calcTotalMarks = 0;

      const processQuestions = (qs: any[]) => {
        if (!qs) return;
        calcTotalQuestions += qs.length;
        qs.forEach((q: any) => {
          calcTotalMarks += (Number(q.marks) || 0);
          // Security: Strip stored display numbers from being persisted
          if (q.questionNumber !== undefined) {
             delete q.questionNumber;
          }
        });
      };

      draft.examData.sections.forEach((sec: any) => {
        processQuestions(sec.questions);
        if (sec.subsections) {
          sec.subsections.forEach((sub: any) => {
            processQuestions(sub.questions);
          });
        }
      });

      if (!draft.examData.exam) draft.examData.exam = {};
      draft.examData.exam.totalQuestions = calcTotalQuestions;
      draft.examData.exam.totalMarks = calcTotalMarks;
      draft.totalMarks = calcTotalMarks;
    }

    // Tell Mongoose the Mixed type field changed
    draft.markModified('examData');
    await draft.save();
    return draft;
  }

  async deleteDraft(draftId: string, userId: string) {
    const draft = await ExamDraft.findById(draftId);
    if (!draft) throw new ApiError(404, 'Draft not found');
    
    const hasAccess = await this.checkAccess(draft, userId);
    if (!hasAccess) throw new ApiError(403, 'Unauthorized access to draft');

    await ExamDraft.findByIdAndDelete(draftId);
    return true;
  }
}

export default new DraftService();


