import ExamAttempt from '../models/ExamAttempt';
import ExamResult from '../models/ExamResult';
import QuestionResponse from '../models/QuestionResponse';
import Question from '../models/Question';
import ApiError from '../../../utils/ApiError';

export class ExamAnalyticsService {
    static async getAttemptAnalytics(attemptId: string, user: any) {
        const attempt = await ExamAttempt.findById(attemptId).populate('examId');
        if (!attempt) throw new ApiError(404, 'Attempt not found');

        const exam: any = attempt.examId;
        const isOwner = exam.ownerId?.toString() === user.id.toString();
        const isAttemptUser = attempt.userId.toString() === user.id.toString();
        const isAdmin = user.role === 'admin' || user.role === 'superadmin';

        if (!isAttemptUser && !isOwner && !isAdmin) {
            throw new ApiError(403, 'Not authorized to view these analytics');
        }

        const result = await ExamResult.findOne({ attemptId });
        if (!result) throw new ApiError(404, 'Result not finalized yet');

        // Note: For Institution exams, we might block this if result.published === false.

        const responses = await QuestionResponse.find({ attemptId }).lean();
        
        let rankData = null;
        if (attempt.sessionType === 'INSTITUTION') {
            const higherScoresCount = await ExamResult.countDocuments({ examId: attempt.examId, totalScore: { $gt: result.totalScore } });
            const totalParticipants = await ExamResult.countDocuments({ examId: attempt.examId });
            const topper = await ExamResult.findOne({ examId: attempt.examId }).sort({ totalScore: -1 }).select('totalScore');
            
            const rank = higherScoresCount + 1;
            const percentile = totalParticipants > 1 ? (((totalParticipants - rank) / totalParticipants) * 100).toFixed(2) : 100;
            
            rankData = {
                rank,
                totalParticipants,
                percentile,
                topperScore: topper ? topper.totalScore : result.totalScore
            };
        }

        return {
            attempt,
            result,
            responses,
            rankData
        };
    }

    static async getExamLifetimeAnalytics(examId: string, user: any) {
        // Fetch all finalized results for this exam and user
        const results = await ExamResult.find({ examId, userId: user.id, published: true }).sort({ createdAt: 1 }).lean();
        
        if (!results || results.length === 0) {
            return { totalAttempts: 0, history: [], bestScore: 0 };
        }

        const attemptIds = results.map(r => r.attemptId);
        
        // Fetch attempts for dates and durations
        const attempts = await ExamAttempt.find({ _id: { $in: attemptIds } }).lean();
        const attemptMap = new Map(attempts.map((a: any) => [a._id.toString(), a]));

        // Calculate progress array with diffs
        const progressHistory = results.map((r, index) => {
            const attemptInfo = attemptMap.get(r.attemptId.toString());
            const prev = index > 0 ? results[index - 1] : null;

            return {
                ...r,
                attemptNumber: index + 1,
                date: attemptInfo ? attemptInfo.startTime : r.createdAt,
                scoreDiff: prev ? Number((r.totalScore - prev.totalScore).toFixed(2)) : 0,
                accuracyDiff: prev ? Number((r.accuracyPercentage - prev.accuracyPercentage).toFixed(2)) : 0,
                timeDiff: prev ? Number((r.timeTakenSeconds - prev.timeTakenSeconds).toFixed(2)) : 0,
                wrongDiff: prev ? r.incorrectCount - prev.incorrectCount : 0,
                skippedDiff: prev ? r.skippedCount - prev.skippedCount : 0,
            };
        }).reverse(); // Latest first for history list

        const bestResult = [...results].sort((a, b) => b.totalScore - a.totalScore)[0];
        const bestAttemptNumber = results.findIndex((r: any) => r._id.toString() === (bestResult as any)._id.toString()) + 1;

        // Fetch question responses to calculate topic analytics
        const responses = await QuestionResponse.find({ attemptId: { $in: attemptIds } }).lean();
        const questionIds = [...new Set(responses.map(r => r.questionId))];
        const questions = await Question.find({ _id: { $in: questionIds } }).select('topic subject questionType correctAnswer marks').lean();
        const qMap = new Map(questions.map((q: any) => [q._id.toString(), q]));

        // Topic Analysis
        const topicStats: Record<string, { correct: number, total: number }> = {};
        let totalAnswered = 0;
        let totalTime = 0;

        responses.forEach(r => {
            const q = qMap.get(r.questionId.toString());
            if (!q) return;

            const category = q.topic || q.subject || 'Uncategorized';
            if (!topicStats[category]) topicStats[category] = { correct: 0, total: 0 };

            if (r.status === 'answered' || r.status === 'answered_and_marked_for_review') {
                totalAnswered++;
                totalTime += r.timeSpentSeconds || 0;
                topicStats[category].total++;
                
                // Simplified correctness check for analytics
                if (q.questionType === 'MULTIPLE_CORRECT') {
                    // Check if exact match of comma separated string
                    const correctArr = q.correctAnswer ? q.correctAnswer.split(',').sort().join(',') : '';
                    const userArr = r.selectedOption ? r.selectedOption.split(',').sort().join(',') : '';
                    if (correctArr === userArr && correctArr.length > 0) topicStats[category].correct++;
                } else if (q.questionType !== 'DESCRIPTIVE') {
                    if (r.selectedOption === q.correctAnswer && r.selectedOption) {
                        topicStats[category].correct++;
                    }
                } else if ((r as any).marksObtained !== undefined && (r as any).marksObtained > 0) {
                    topicStats[category].correct++;
                }
            }
        });

        const topicArray = Object.keys(topicStats).map(topic => ({
            topic,
            accuracy: topicStats[topic].total > 0 ? (topicStats[topic].correct / topicStats[topic].total) * 100 : 0
        })).filter(t => t.accuracy > 0 || topicStats[t.topic].total > 0).sort((a, b) => b.accuracy - a.accuracy);

        const strongTopics = topicArray.filter(t => t.accuracy >= 70).slice(0, 3);
        const weakTopics = [...topicArray].sort((a, b) => a.accuracy - b.accuracy).filter(t => t.accuracy < 50).slice(0, 3);

        // Basic insights
        const insights = [];
        if (results.length > 1) {
            const first = results[0].totalScore;
            const last = results[results.length - 1].totalScore;
            const improvement = Number((last - first).toFixed(2));
            if (improvement > 0) {
                insights.push(`Your score improved by ${improvement} marks over your ${results.length} attempts.`);
            } else if (improvement < 0) {
                insights.push(`Your score declined by ${Math.abs(improvement)} marks over your recent attempts. Review your weak areas.`);
            }
        }
        
        if (weakTopics.length > 0) {
            insights.push(`${weakTopics[0].topic} remains your weakest topic at ${weakTopics[0].accuracy.toFixed(0)}% accuracy.`);
        }

        if (totalAnswered > 0 && results.length > 1) {
            const avgTimeFirst = results[0].timeTakenSeconds / (results[0].correctCount + results[0].incorrectCount || 1);
            const avgTimeLast = results[results.length - 1].timeTakenSeconds / (results[results.length - 1].correctCount + results[results.length - 1].incorrectCount || 1);
            if (avgTimeFirst - avgTimeLast > 10) {
                insights.push(`You solve questions ${(avgTimeFirst - avgTimeLast).toFixed(0)} seconds faster on average.`);
            }
        }

        return {
            totalAttempts: results.length,
            bestScore: Number(bestResult.totalScore.toFixed(2)),
            bestAttemptNumber,
            bestAttemptDate: bestResult.createdAt,
            history: progressHistory.map((h: any) => ({ ...h, totalScore: Number(h.totalScore.toFixed(2)), accuracyPercentage: Number(h.accuracyPercentage.toFixed(2)) })),
            strongTopics,
            weakTopics,
            insights
        };
    }
}

export default ExamAnalyticsService;
