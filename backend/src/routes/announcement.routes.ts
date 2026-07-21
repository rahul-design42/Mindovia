import { Router } from 'express';
import * as announcementController from '../controllers/announcement.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.post('/', authorizeRoles('Institution Admin', 'Teacher', 'Platform Admin'), announcementController.createAnnouncement);
router.get('/', announcementController.getAnnouncements);

export default router;
