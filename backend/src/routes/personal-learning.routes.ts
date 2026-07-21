import { Router } from 'express';
import * as personalLearningController from '../controllers/personal-learning.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/overview', personalLearningController.getOverview);
router.get('/practice', personalLearningController.getPracticeDashboard);
router.post('/practice/session', personalLearningController.startPracticeSession);
router.get('/revision', personalLearningController.getRevisionDashboard);
router.get('/progress', personalLearningController.getProgressAnalytics);

export default router;
