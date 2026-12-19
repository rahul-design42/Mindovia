import { Router } from 'express';
import * as classController from '../controllers/class.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();
router.use(authenticate);

router.post('/', classController.createClass);
router.get('/', classController.getClasses);
router.get('/:id', classController.getClassById);
router.patch('/:id', classController.updateClass);
router.put('/:id/students', classController.setStudents);
router.delete('/:id', classController.deleteClass);

export default router;
