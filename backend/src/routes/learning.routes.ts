import { Router } from 'express';
import * as learningController from '../controllers/learning.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/space/:id', learningController.getLearningSpaceDetails);

export default router;
