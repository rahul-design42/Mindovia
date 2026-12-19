import { Router } from 'express';
import * as testController from '../controllers/test.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/', testController.getTests);
router.get('/:id', testController.getTestById);
router.post('/', authorizeRoles('Platform Admin'), testController.createTest);
router.put('/:id', authorizeRoles('Platform Admin'), testController.updateTest);
router.delete('/:id', authorizeRoles('Platform Admin'), testController.deleteTest);
router.post('/:id/start', testController.startTest);
router.post('/:id/submit', testController.submitTest);

export default router;
