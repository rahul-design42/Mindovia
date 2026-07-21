import { Router } from 'express';
import * as analyticsController from '../controllers/analytics.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/overview', analyticsController.getOverview);
router.get('/subjects', analyticsController.getSubjectAnalytics);
router.get('/growth', analyticsController.getGrowthTrend);
router.get('/weak-areas', analyticsController.getWeakAreas);
router.get('/strengths', analyticsController.getStrengths);

export default router;
