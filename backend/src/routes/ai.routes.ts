import { Router } from 'express';
import * as aiController from '../controllers/ai.controller';

const router = Router();

router.post('/chat', aiController.chat);
router.post('/strategy', aiController.strategy);
router.post('/recommendations', aiController.recommendations);

export default router;
