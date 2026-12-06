import mongoose from 'mongoose';
import Exam from '../models/Exam';
import UserExam from '../models/UserExam';
import Question from '../models/Question';
import ExamDraft from '../models/ExamDraft';
import ExamResult from '../models/ExamResult';
import ExamAttempt from '../models/ExamAttempt';
import QuestionResponse from '../models/QuestionResponse';
import Section from '../models/Section';
import Subsection from '../models/Subsection';
import InstitutionMember from '../../../models/InstitutionMember';
import ApiError from '../../../utils/ApiError';

export class ExamBuilderService {
    static async generateExam(data: any) {
        const { title, duration, examType, paperType, year, filters, totalQuestions } = data;
        
        let query: any = { status: 'published' };
        if (filters) {
            if (filters.subject) query.subject = filters.subject;
            if (filters.year) query.year = filters.year;
            if (filters.paperId) query.paperId = filters.paperId;
        }
        
        const limit = totalQuestions || 100;
        const questions = await Question.find(query).limit(limit).select('_id marks');
        
        if (questions.length === 0) throw new ApiError(404, 'No questions found matching criteria');
        
        const totalMarks = questions.reduce((sum: number, q: any) => sum + (q.marks || 2), 0);
        const questionIds = questions.map(q => q._id);

        return await Exam.create({
            title,
            duration,
            totalMarks,
            totalQuestions: questions.length,
            questionIds,
            examType,
            paperType,
            year
        });
    }

    static async getExams(filters: any, user: any, query: any) {
        // Normal users only see published exams. Admins see all IF they pass ?admin=true
        if (!(query.admin === 'true' && user?.globalRole === 'Platform Admin')) {
            filters.status = 'published';
        }

        if (query.myExams === 'true') {
            filters.ownerId = user?._id;
            if (!query.institutionId) {
                filters.institutionId = { $exists: false }; // Personal exams only
            }
        }

        const exams = await Exam.find(filters).select('-questionIds').sort({ createdAt: -1 }).lean();

        // Attach user progress
        if (user) {
            const examIds = exams.map((e: any) => e._id);
            const results = await ExamResult.find({ examId: { $in: examIds }, userId: user._id, published: true }).lean();
            
            exams.forEach((exam: any) => {
                const examResults = results.filter((r: any) => r.examId.toString() === exam._id.toString());
                if (examResults.length > 0) {
                    examResults.sort((a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
                    const best = [...examResults].sort((a: any, b: any) => ((b.totalScore || 0) - (a.totalScore || 0)))[0];
                    const latest = examResults[examResults.length - 1];
                    exam.userProgress = {
                        attempts: examResults.length,
                        bestScore: best?.totalScore != null ? Number(Number(best.totalScore).toFixed(2)) : 0,
                        latestScore: latest?.totalScore != null ? Number(Number(latest.totalScore).toFixed(2)) : 0,
                        latestDate: latest?.createdAt
                    };
                } else {
                    exam.userProgress = { attempts: 0 };
                }
            });
        }

        // Fetch drafts
        let drafts: any[] = [];
        
        if (query.institutionId) {
           const member = await InstitutionMember.findOne({ institutionId: query.institutionId, userId: user._id });
           if (member) {
               if (member.role === 'Owner' || member.role === 'Institution Admin') {
                   drafts = await ExamDraft.find({ institutionId: query.institutionId }).lean();
               } else if (member.role === 'Teacher') {
                   drafts = await ExamDraft.find({ institutionId: query.institutionId, ownerId: user._id }).lean();
               }
           }
        } else if (query.myExams === 'true') {
           drafts = await ExamDraft.find({ institutionId: { $exists: false }, ownerId: user._id }).lean();
        }

        const formattedDrafts = drafts.map(d => ({
            _id: d._id,
            title: d.examData?.exam?.title || 'Untitled Draft',
            description: d.examData?.exam?.description || 'Draft Exam',
            durationMinutes: d.examData?.exam?.durationMinutes || 0,
            totalMarks: d.examData?.exam?.totalMarks || 0,
            totalQuestions: d.examData?.exam?.totalQuestions || 0,
            status: 'draft',
            isDraft: true, // flag for frontend
            createdAt: d.createdAt,
            ownerId: d.ownerId
        }));

        return [...exams, ...formattedDrafts].sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    static async getExamDetails(examId: string, user: any) {
        const exam: any = await Exam.findById(examId).lean();
        if (!exam) throw new ApiError(404, 'Exam not found');

        const isAdmin = user?.globalRole === 'Platform Admin';
        const isOwner = exam.ownerId?.toString() === user?._id?.toString();

        if (exam.status !== 'published' && !isAdmin && !isOwner) {
            throw new ApiError(403, 'This exam is currently not available');
        }

        // Answer keys / model answers / explanations must never be visible to a
        // student before or during an attempt. They may be shown to: the exam
        // owner/admin, an Institution Admin/Owner of the exam's institution, or a
        // student who already has a *published* result for this exam (i.e. the
        // solutions-review screen, after submission).
        let canSeeAnswers = isAdmin || isOwner;
        if (!canSeeAnswers && exam.institutionId && user?._id) {
            const member = await InstitutionMember.findOne({ institutionId: exam.institutionId, userId: user._id });
            if (member && (member.role === 'Owner' || member.role === 'Institution Admin')) {
                canSeeAnswers = true;
            }
        }
        if (!canSeeAnswers && user?._id) {
            const publishedResult = await ExamResult.exists({ examId: exam._id, userId: user._id, published: true });
            if (publishedResult) canSeeAnswers = true;
        }

        const stripAnswers = (q: any) => {
            if (canSeeAnswers) return q;
            const { correctAnswer, modelAnswer, explanation, expectedKeywords, ...safe } = q;
            return safe;
        };

        const sections = await Section.find({ examId: exam._id }).lean();
        const subsections = await Subsection.find({ sectionId: { $in: sections.map(s => s._id) } }).lean();
        const questions = (await Question.find({ examId: exam._id }).lean()).map(stripAnswers);

        const examData: any = {
            ...exam,
            sections: sections.map((sec: any) => {
                const secSubsections = subsections.filter((sub: any) => sub.sectionId.toString() === sec._id.toString());

                return {
                    ...sec,
                    subsections: secSubsections.map((sub: any) => ({
                        ...sub,
                        questions: questions.filter((q: any) => q.subsectionId && q.subsectionId.toString() === sub._id.toString())
                    })),
                    questions: questions.filter((q: any) => q.sectionId.toString() === sec._id.toString() && !q.subsectionId)
                };
            })
        };

        if ((exam as any).questionIds && (exam as any).questionIds.length > 0 && examData.sections.length === 0) {
            const flatQuestions = (await Question.find({ _id: { $in: (exam as any).questionIds } }).lean()).map(stripAnswers);
            examData.questions = flatQuestions;
        }

        return examData;
    }

    static async updateExamDetails(examId: string, data: any) {
        const updateData: any = {};
        if (data.title !== undefined) updateData.title = data.title;
        if (data.status !== undefined) updateData.status = data.status;
        if (data.subject !== undefined) updateData.subject = data.subject.toLowerCase();

        const exam = await Exam.findByIdAndUpdate(examId, updateData, { new: true });
        if (!exam) throw new ApiError(404, 'Exam not found');
        return exam;
    }

    static async deleteExamAdmin(examId: string, user: any) {
        const exam = await Exam.findById(examId);
        if (!exam) throw new ApiError(404, 'Exam not found');

        if (user?.globalRole !== 'Platform Admin') {
            if (!exam.ownerId || exam.ownerId.toString() !== user._id.toString()) {
                throw new ApiError(403, 'Not authorized to delete this exam');
            }
        }

        await Section.deleteMany({ examId: exam._id });
        await Question.deleteMany({ examId: exam._id });
        
        // Find all attempts to delete their responses and results
        const attempts = await ExamAttempt.find({ examId: exam._id }).select('_id');
        const attemptIds = attempts.map(a => a._id);
        
        await QuestionResponse.deleteMany({ attemptId: { $in: attemptIds } });
        await ExamResult.deleteMany({ examId: exam._id });
        await ExamAttempt.deleteMany({ examId: exam._id });
        
        await Exam.findByIdAndDelete(examId);
    }

    static async uploadUserExam(data: any, userId: string) {
        const { title, description, durationMinutes, tags, examData } = data;
        
        if (!examData || typeof examData !== 'object') {
            throw new ApiError(400, 'Invalid or missing examData JSON');
        }

        const questions = examData.questions || [];
        if (!Array.isArray(questions) || questions.length === 0) {
            throw new ApiError(400, 'Exam must contain at least 1 question');
        }

        for (let i = 0; i < questions.length; i++) {
            const q = questions[i];
            if (!q.questionText || !q.options || !q.correctAnswer) {
                throw new ApiError(400, `Question at index ${i} is missing required fields (questionText, options, correctAnswer)`);
            }
        }

        const newExam = new UserExam({
            userId,
            title: title || examData.title || 'Untitled Exam',
            description: description || examData.description || '',
            durationMinutes: durationMinutes || examData.durationMinutes || 60,
            tags: tags || examData.tags || [],
            questionCount: questions.length,
            examData
        });

        return await newExam.save();
    }

    static async getUserExams(userId: string) {
        return await UserExam.find({ userId }).select('-examData.questions').sort({ createdAt: -1 });
    }

    static async getUserExamDetails(examId: string, userId: string) {
        const exam = await UserExam.findOne({ _id: examId, userId }).lean();
        if (!exam) throw new ApiError(404, 'Exam not found');
        return exam;
    }

    static async deleteUserExam(examId: string, userId: string) {
        const exam = await UserExam.findOneAndDelete({ _id: examId, userId });
        if (!exam) throw new ApiError(404, 'Exam not found');
        return exam;
    }
}

export default ExamBuilderService;

