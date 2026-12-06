import ExamAttempt from '../models/ExamAttempt';
import QuestionResponse from '../models/QuestionResponse';
import ExamResult from '../models/ExamResult';
import Exam from '../models/Exam';
import Question from '../models/Question';
import ApiError from '../../../utils/ApiError';

export class ExamEvaluationService {
    static async submitAttempt(attemptId: string, user: any) {
        const attempt = await ExamAttempt.findOne({ _id: attemptId, userId: user.id });
        
        if (!attempt) throw new ApiError(404, 'Attempt not found');
        if (attempt.submitted) throw new ApiError(400, 'Already submitted');

        const exam: any = await Exam.findById(attempt.examId);
        if (!exam) throw new ApiError(404, 'Exam not found');

        let examQuestions: any[] = [];
        if (exam.questionIds && exam.questionIds.length > 0) {
            examQuestions = await Question.find({ _id: { $in: exam.questionIds } }).select('correctAnswer marks negativeMarks questionType');
        } else {
            examQuestions = await Question.find({ examId: exam._id }).select('correctAnswer marks negativeMarks questionType');
        }

        const responses = await QuestionResponse.find({ attemptId });

        let score = 0;
        let correctCount = 0;
        let incorrectCount = 0;
        let skippedCount = 0;
        let hasPendingEvaluation = false;
        let totalTimeSpent = 0;

        const questionsMap = new Map(examQuestions.map(q => [q._id.toString(), q]));

        responses.forEach((ans: any) => {
            const q = questionsMap.get(ans.questionId.toString());
            totalTimeSpent += ans.timeSpentSeconds || 0;
            if (!q) return;

            if (ans.selectedOption || ans.descriptiveAnswer || (ans.attachments && ans.attachments.length > 0)) {
                const isDescriptive = q.questionType === 'DESCRIPTIVE';
                if (isDescriptive) {
                    hasPendingEvaluation = true; // Teacher needs to evaluate this
                } else if (ans.selectedOption === q.correctAnswer) {
                    correctCount++;
                    score += q.marks || 0;
                } else {
                    incorrectCount++;
                    score -= q.negativeMarks || 0;
                }
            } else {
                skippedCount++;
            }
        });

        // Finalize Attempt
        attempt.submitted = true;
        attempt.endTime = new Date();
        await attempt.save();

        const totalAnswered = correctCount + incorrectCount;
        const accuracyPercentage = totalAnswered > 0 ? (correctCount / totalAnswered) * 100 : 0;

        // Determine if results should be published immediately
        let isPublished = false;
        if (exam.examCategory === 'PERSONAL' || exam.examCategory === 'PERSONAL_LEARNING') {
            isPublished = true;
        } else if (exam.examCategory === 'INSTITUTION') {
            const vis = (exam as any).publishSettings?.resultVisibility || 'IMMEDIATE';
            if (vis === 'IMMEDIATE') isPublished = true;
            else if (vis === 'AFTER_EVALUATION' && !hasPendingEvaluation) isPublished = true;
            else if (vis === 'MANUAL') isPublished = false;
        }

        // Create Result
        const result = await ExamResult.create({
            attemptId,
            userId: user.id,
            examId: exam._id,
            totalScore: score,
            correctCount,
            incorrectCount,
            skippedCount,
            accuracyPercentage,
            timeTakenSeconds: totalTimeSpent || Math.floor((attempt.endTime.getTime() - attempt.startTime.getTime()) / 1000),
            isEvaluated: !hasPendingEvaluation,
            published: isPublished
        });

        return result;
    }

    static async getExamSubmissions(examId: string, user: any) {
        const exam = await Exam.findById(examId);
        if (!exam) throw new ApiError(404, 'Exam not found');

        // Allow owner or admins
        if (exam.ownerId?.toString() !== user._id.toString() && user.globalRole !== 'Platform Admin') {
            throw new ApiError(403, 'Not authorized to view submissions');
        }

        const results = await ExamResult.find({ examId })
            .populate('userId', 'name email profileImage')
            .lean();

        // Count pending evaluations
        const pendingCount = await ExamResult.countDocuments({ examId, isEvaluated: false });

        return {
            results,
            summary: {
                totalSubmissions: results.length,
                pendingEvaluations: pendingCount,
                averageScore: results.reduce((acc, curr) => acc + curr.totalScore, 0) / (results.length || 1)
            }
        };
    }

    static async evaluateDescriptiveAnswer(attemptId: string, questionId: string, evaluationData: any, user: any) {
        const { marks, teacherRemarks } = evaluationData;
        
        const attempt = await ExamAttempt.findById(attemptId);
        if (!attempt) throw new ApiError(404, 'Attempt not found');

        const exam = await Exam.findById(attempt.examId);
        if (!exam) throw new ApiError(404, 'Exam not found');

        if (exam.ownerId?.toString() !== user._id.toString() && user.globalRole !== 'Platform Admin') {
            throw new ApiError(403, 'Not authorized to evaluate');
        }

        const response = await QuestionResponse.findOne({ attemptId, questionId });
        if (!response) throw new ApiError(404, 'Response not found');

        // Update response with evaluation
        response.marksObtained = marks;
        response.teacherRemarks = teacherRemarks;
        response.isEvaluated = true;
        await response.save();

        // Recalculate ExamResult totalScore from scratch so re-evaluation and
        // objective + descriptive scores are always summed consistently.
        const result = await ExamResult.findOne({ attemptId });
        if (result) {
            const allResponses = await QuestionResponse.find({ attemptId });
            const questionIds = allResponses.map(r => r.questionId);
            const questions = await Question.find({ _id: { $in: questionIds } })
                .select('correctAnswer marks negativeMarks questionType');
            const questionsMap = new Map(questions.map((q: any) => [q._id.toString(), q]));

            let newScore = 0;
            let allEvaluated = true;

            allResponses.forEach(r => {
                const q = questionsMap.get(r.questionId.toString());
                if (!q) return;

                if (q.questionType === 'DESCRIPTIVE') {
                    if (r.isEvaluated && r.marksObtained !== undefined) {
                        newScore += r.marksObtained;
                    } else if (r.selectedOption || r.descriptiveAnswer || (r.attachments && r.attachments.length > 0)) {
                        allEvaluated = false;
                    }
                } else if (r.selectedOption) {
                    if (r.selectedOption === q.correctAnswer) {
                        newScore += q.marks || 0;
                    } else {
                        newScore -= q.negativeMarks || 0;
                    }
                }
            });

            result.totalScore = newScore;
            result.isEvaluated = allEvaluated;

            // Check if we should auto-publish now
            if (allEvaluated && (exam as any).publishSettings?.resultVisibility === 'AFTER_EVALUATION') {
                result.published = true;
            }

            await result.save();
        }

        return response;
    }
}

export default ExamEvaluationService;
