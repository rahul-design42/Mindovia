import { Router } from 'express';
import * as userExamController from '../modules/exam/controllers/userExam.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.post('/upload', userExamController.uploadExam);
router.get('/my-exams', userExamController.getMyExams);
router.get('/:id', userExamController.getExamById);
router.delete('/:id', userExamController.deleteExam);

export default router;
