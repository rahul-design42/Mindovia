import { Router } from 'express';
import * as subjectController from '../controllers/subject.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/', subjectController.getSubjects);
router.post('/', authorizeRoles('Institution Admin', 'Teacher', 'Platform Admin'), subjectController.createSubject);
router.get('/:id', subjectController.getSubjectById);
router.get('/:id/chapters', subjectController.getSubjectChapters);
router.get('/:id/progress', subjectController.getSubjectProgress);

export default router;
