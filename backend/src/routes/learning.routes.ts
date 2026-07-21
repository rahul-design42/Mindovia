import { Router } from 'express';
import * as learningController from '../controllers/learning.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/spaces', learningController.getLearningSpaces);
router.get('/space/:id', learningController.getLearningSpaceDetails);
router.get('/personal-stats', learningController.getPersonalStats);

export default router;
