import { Router } from 'express';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';
import { upload } from '../middlewares/upload.middleware';
import { uploadAndParsePaper } from '../controllers/paper.controller';
import { getQuestionsForReview, updateQuestionStatus, editQuestionBody, getPublishedQuestions, getQuestionDetails } from '../controllers/question.controller';
import { generateExam, getExams, getExamDetails, updateExamDetails, deleteExamAdmin } from '../modules/exam/controllers/exam.controller';
import { startAttempt, autosaveAnswer, submitAttempt, getAttemptAnalytics, getAttempt, getExamSubmissions, evaluateDescriptiveAnswer, getExamLifetimeProgress, recordIntegrityEvent } from '../modules/exam/controllers/testAttempt.controller';
import { previewExamImport, importExam } from '../controllers/import.controller';
import { requireAdmin, requireModerator } from '../middlewares/rbac.middleware';

const router = Router();

// Apply auth middleware to all UPSC routes
router.use(authenticate);

// 1. Exam Import System (Admin & Educators) - Replaces PDF Upload
router.post('/exams/import/preview', authorizeRoles('Teacher', 'Institution Admin', 'Platform Admin'), previewExamImport);
router.post('/exams/import', authorizeRoles('Teacher', 'Institution Admin', 'Platform Admin'), importExam);

// Legacy PDF Upload (Deprecated)
router.post('/papers/upload', requireAdmin, upload.single('file'), uploadAndParsePaper);

// 2. Question Review & Moderation (Moderators & Admins)
router.get('/questions/review', requireModerator, getQuestionsForReview);
router.get('/questions/published', getPublishedQuestions); // Public
router.get('/questions/:id', requireModerator, getQuestionDetails);
router.put('/questions/:id/status', requireModerator, updateQuestionStatus);
router.put('/questions/:id', requireModerator, editQuestionBody);

// 3. Exam Generation & Fetching
router.post('/exams/generate', requireAdmin, generateExam);
router.get('/exams', getExams);
router.get('/exams/:id', getExamDetails);
router.put('/exams/:id', requireAdmin, updateExamDetails);
router.delete('/exams/:id', authenticate, deleteExamAdmin);

// 4. Test Attempt Engine
router.post('/attempts/start', startAttempt);
router.put('/attempts/:attemptId/answer', autosaveAnswer);
router.post('/attempts/:attemptId/submit', submitAttempt);
router.post('/attempts/:attemptId/integrity-event', recordIntegrityEvent);
router.get('/attempts/:attemptId', getAttempt);
router.get('/attempts/:attemptId/analytics', getAttemptAnalytics);
router.get('/exams/:examId/progress', authenticate, getExamLifetimeProgress);

// 5. Teacher Review & Analytics
router.get('/exams/:examId/submissions', authenticate, getExamSubmissions);
router.put('/attempts/:attemptId/evaluate/:questionId', authenticate, evaluateDescriptiveAnswer);

export default router;
