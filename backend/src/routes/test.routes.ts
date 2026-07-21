import { Router } from 'express';
import * as testController from '../controllers/test.controller';

const router = Router();

router.get('/', testController.getTests);
router.get('/:id', testController.getTestById);
router.post('/', testController.createTest);
router.put('/:id', testController.updateTest);
router.delete('/:id', testController.deleteTest);
router.post('/:id/start', testController.startTest);
router.post('/:id/submit', testController.submitTest);

export default router;
