import { Router } from 'express';
import * as plannerController from '../controllers/planner.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/', plannerController.getPlans);
router.post('/', plannerController.createPlan);
router.put('/:id', plannerController.updatePlan);
router.delete('/:id', plannerController.deletePlan);

export default router;
