import ExamAttempt from '../models/ExamAttempt';
import QuestionResponse from '../models/QuestionResponse';
import Exam from '../models/Exam';
import Question from '../models/Question';
import ApiError from '../../../utils/ApiError';

export class ExamAttemptService {
    static async startAttempt(examId: string, userId: string) {
        const exam = await Exam.findById(examId);
        if (!exam) throw new ApiError(404, 'Exam not found');

        // Phase 3: Schedule & Policy Validations
        const now = new Date();
        
        if (exam.scheduledAt) {
            const scheduledStart = new Date(exam.scheduledAt);
            if (now < scheduledStart) {
                throw new ApiError(403, `This exam has not started yet. Starts at: ${scheduledStart.toLocaleString()}`);
            }
        }

        if (exam.examCategory === 'INSTITUTION') {
            const { publishSettings } = exam as any;
            
            if (!publishSettings || !publishSettings.startAt) {
                throw new ApiError(400, 'This Institution exam is missing scheduling configuration.');
            }

            const startAt = new Date(publishSettings.startAt);

            if (now < startAt) {
                throw new ApiError(403, `This exam has not started yet. Starts at: ${startAt.toLocaleString()}`);
            }

            // Late Entry Validation
            if (publishSettings.lateEntryAllowed && publishSettings.lateEntryBufferMinutes) {
                const lateEntryDeadline = new Date(startAt.getTime() + publishSettings.lateEntryBufferMinutes * 60000);
                if (now > lateEntryDeadline) {
                    throw new ApiError(403, `Late entry period has expired. You cannot start the exam now.`);
                }
            } else if (!publishSettings.lateEntryAllowed) {
                // If late entry isn't allowed at all, maybe give a tiny 2 min buffer for network latency
                const strictDeadline = new Date(startAt.getTime() + 2 * 60000);
                if (now > strictDeadline) {
                    throw new ApiError(403, `Late entry is not allowed for this exam.`);
                }
            }
        }

        let qIds = (exam as any).questionIds || [];
        if (qIds.length === 0) {
            const questions = await Question.find({ examId }).select('_id');
            qIds = questions.map((q: any) => q._id);
        }

        let finalQIds = [...qIds];
        
        if ((exam as any).randomization?.questionOrder === 'random') {
            finalQIds = finalQIds.sort(() => Math.random() - 0.5); 
        }

        const durationMinutes = exam.durationMinutes || 60;
        const startTime = new Date();
        const scheduledEndTime = new Date(startTime.getTime() + durationMinutes * 60000);

        const attempt = await ExamAttempt.create({
            userId,
            examId,
            sessionType: exam.examCategory === 'PERSONAL' ? 'PERSONAL_LEARNING' : (exam.examCategory || 'PERSONAL_LEARNING'),
            resolvedQuestionOrder: finalQIds,
            startTime,
            scheduledEndTime
        });

        // Initialize question responses in bulk
        const responses = finalQIds.map(qId => ({
            attemptId: attempt._id,
            questionId: qId,
            status: 'not_visited',
            timeSpentSeconds: 0
        }));
        await QuestionResponse.insertMany(responses);

        return attempt;
    }

    static async autosaveAnswer(attemptId: string, userId: string, data: any) {
        const { questionId, selectedOption, descriptiveAnswer, attachments, status, timeSpentSeconds } = data;

        const attempt = await ExamAttempt.findOne({ _id: attemptId, userId, submitted: false });
        if (!attempt) throw new ApiError(400, 'Attempt not found or already submitted');

        // Update the specific question response
        const updatePayload: any = { status };
        if (selectedOption !== undefined) updatePayload.selectedOption = selectedOption;
        if (descriptiveAnswer !== undefined) updatePayload.descriptiveAnswer = descriptiveAnswer;
        if (attachments !== undefined) updatePayload.attachments = attachments;
        if (timeSpentSeconds !== undefined) updatePayload.$inc = { timeSpentSeconds };

        await QuestionResponse.findOneAndUpdate(
            { attemptId, questionId },
            updatePayload,
            { new: true, runValidators: true }
        );

        // Server-Side Time Expiry Verification
        if (attempt.scheduledEndTime) {
            const endAt = attempt.scheduledEndTime;
            // Strict 10-second grace period for latency
            if (new Date() > new Date(endAt.getTime() + 10000)) {
                // If late, auto-submit and refuse answer
                if (!attempt.submitted) {
                    attempt.submitted = true;
                    attempt.endTime = new Date();
                    await attempt.save();
                }
                throw new ApiError(403, 'The exam duration has strictly expired. Answers are no longer accepted and the exam has been auto-submitted.');
            }
        }

        attempt.lastActivityTime = new Date();
        await attempt.save();
        
        return attempt;
    }

    static async getAttempt(attemptId: string, user: any) {
        let attempt: any = await ExamAttempt.findById(attemptId).populate('examId').lean();
        if (!attempt) throw new ApiError(404, 'Attempt not found');

        if (attempt.userId.toString() !== user._id.toString() && user.globalRole !== 'Platform Admin') {
            throw new ApiError(404, 'Attempt not found');
        }

        const responses = await QuestionResponse.find({ attemptId }).lean();
        attempt.answers = responses;

        if (!attempt.examId) {
            // For practice sessions where examId is null
            attempt.resolvedQuestionOrder = await Question.find({ _id: { $in: attempt.resolvedQuestionOrder } }).lean();
        }

        return attempt;
    }

    static async recordIntegrityEvent(attemptId: string, user: any, event: any) {
        const attempt = await ExamAttempt.findOne({ _id: attemptId, userId: user.id });
        if (!attempt) throw new ApiError(404, 'Attempt not found');
        
        if (!attempt.integrityEvents) attempt.integrityEvents = [];
        
        attempt.integrityEvents.push({
            type: event.type,
            timestamp: event.timestamp || new Date(),
            durationSeconds: event.durationSeconds,
            metadata: event.metadata
        });
        
        await attempt.save();
        return attempt;
    }
}

export default ExamAttemptService;
