import { Router } from 'express';
import * as announcementController from '../controllers/announcement.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.post('/', announcementController.createAnnouncement);
router.get('/', announcementController.getAnnouncements);
router.delete('/:id', announcementController.deleteAnnouncement);

export default router;
