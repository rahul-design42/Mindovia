import mongoose from 'mongoose';
import Exam from '../models/Exam';
import Question from '../models/Question';
import Section from '../models/Section';
import Subsection from '../models/Subsection';
import ExamAttempt from '../models/ExamAttempt';
import QuestionResponse from '../models/QuestionResponse';
import ExamResult from '../models/ExamResult';
import ExamDraft from '../models/ExamDraft';
import ExamAuditLog from '../models/ExamAuditLog';
import ApiError from '../../../utils/ApiError';

export class ExamDeletionService {
    static async deleteExam(examId: string, user: any) {
        // 1. Permission checks
        const exam = await Exam.findById(examId);
        if (!exam) {
            throw new ApiError(404, 'Exam not found');
        }

        if (user.globalRole === 'Student') {
            throw new ApiError(403, 'Students are not allowed to delete exams');
        }

        if (user.globalRole !== 'Platform Admin') {
            // Check institution bounds or personal ownership
            if (exam.institutionId) {
                const member = await mongoose.model('InstitutionMember').findOne({ institutionId: exam.institutionId, userId: user._id });
                if (!member) {
                    throw new ApiError(403, 'Not authorized in this institution');
                }
                if (member.role !== 'Owner' && member.role !== 'Institution Admin' && exam.ownerId.toString() !== user._id.toString()) {
                    throw new ApiError(403, 'You can only delete your own exams');
                }
            } else {
                if (exam.ownerId.toString() !== user._id.toString()) {
                    throw new ApiError(403, 'You do not have permission to delete this personal exam');
                }
            }
        }

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            // Count metadata for audit logging
            const attemptsCount = await ExamAttempt.countDocuments({ examId: exam._id }).session(session);
            const questionsCount = await Question.countDocuments({ examId: exam._id }).session(session);

            // Fetch attempt IDs
            const attempts = await ExamAttempt.find({ examId: exam._id }).select('_id').session(session);
            const attemptIds = attempts.map(a => a._id);

            // 2. Cascade Delete hierarchy
            await QuestionResponse.deleteMany({ attemptId: { $in: attemptIds } }).session(session);
            await ExamResult.deleteMany({ examId: exam._id }).session(session);
            await ExamAttempt.deleteMany({ examId: exam._id }).session(session);

            // Exam Structure
            await Question.deleteMany({ examId: exam._id }).session(session);
            await Subsection.deleteMany({ examId: exam._id }).session(session);
            await Section.deleteMany({ examId: exam._id }).session(session);

            // Cloud Storage Cleanup placeholder (for images/assets)
            // if (exam.assets && exam.assets.length > 0) {
            //    await cloudStorageService.deleteFiles(exam.assets);
            // }

            // Delete the Exam itself
            await Exam.findByIdAndDelete(examId).session(session);

            // Add an Audit Log outside the exam models
            const auditLog = new ExamAuditLog({
                examId: examId.toString(),
                institutionId: exam.institutionId?.toString(),
                deletedBy: user._id,
                reason: 'Systematic Complete Cascade Deletion',
                metadata: {
                    attemptsRemoved: attemptsCount,
                    questionsRemoved: questionsCount,
                    filesRemoved: 0 
                }
            });
            await auditLog.save({ session });

            await session.commitTransaction();
            session.endSession();

            return { success: true, message: 'Exam permanently deleted' };
        } catch (error: any) {
            await session.abortTransaction();
            session.endSession();
            throw new ApiError(500, `Cascade deletion failed: ${error.message}`);
        }
    }

    static async deleteDraft(draftId: string, user: any) {
        const draft = await ExamDraft.findById(draftId);
        if (!draft) throw new ApiError(404, 'Draft not found');

        if (user.globalRole === 'Student') throw new ApiError(403, 'Students cannot delete drafts');

        if (user.globalRole !== 'Platform Admin') {
            if (draft.institutionId) {
                const member = await mongoose.model('InstitutionMember').findOne({ institutionId: draft.institutionId, userId: user._id });
                if (!member) {
                    throw new ApiError(403, 'Not authorized in this institution');
                }
                if (member.role !== 'Owner' && member.role !== 'Institution Admin' && draft.ownerId.toString() !== user._id.toString()) {
                    throw new ApiError(403, 'You can only delete your own drafts');
                }
            } else if (draft.ownerId.toString() !== user._id.toString()) {
                throw new ApiError(403, 'You can only delete your own drafts');
            }
        }

        await ExamDraft.findByIdAndDelete(draftId);
        return { success: true, message: 'Draft deleted successfully' };
    }
}
