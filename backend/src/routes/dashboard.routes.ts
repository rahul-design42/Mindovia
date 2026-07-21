import { Router } from 'express';
import * as dashboardController from '../controllers/dashboard.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/student', dashboardController.getStudentDashboard);
router.get('/teacher', dashboardController.getTeacherDashboard);
router.get('/admin', dashboardController.getPlatformDashboard);

export default router;
