import { Router } from 'express';
import authRoutes from './auth.routes';
import userRoutes from './user.routes';
import chatRoutes, { notificationRoutes } from './chat.routes';
import institutionRoutes from './institution.routes';
import libraryRoutes from './library.routes';
import learningRoutes from './learning.routes';
import classRoutes from './class.routes';
import announcementRoutes from './announcement.routes';
import dashboardRoutes from './dashboard.routes';
import accountRoutes from './account.routes';
import examRoutes from './exam.routes';
import downloadRoutes from './download.routes';
import practiceRoutes from './practice.routes';
import attendanceRoutes from './attendance.routes';
import feesRoutes from './fees.routes';
import { homeworkRoutes, materialRoutes } from './teaching.routes';
import shareRoutes, { savedRoutes } from './share.routes';
import adminRoutes, { appRoutes, errorRoutes, reportRoutes } from './admin.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/institutions', institutionRoutes);
router.use('/chat', chatRoutes);
router.use('/notifications', notificationRoutes);
router.use('/learning', learningRoutes);
router.use('/classes', classRoutes);
router.use('/announcements', announcementRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/account', accountRoutes);
router.use('/exams', examRoutes);
router.use('/library', libraryRoutes);
router.use('/downloads', downloadRoutes);
router.use('/practice', practiceRoutes);
router.use('/materials', materialRoutes);
router.use('/homework', homeworkRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/fees', feesRoutes);
router.use('/share', shareRoutes);
router.use('/saved', savedRoutes);
router.use('/admin', adminRoutes);
router.use('/app', appRoutes);
router.use('/errors', errorRoutes);
router.use('/reports', reportRoutes);

export default router;

