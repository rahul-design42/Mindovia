import { Router } from 'express';
import * as courseController from '../controllers/course.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/', courseController.getCourses);
router.get('/:id', courseController.getCourseById);
router.post('/', authorizeRoles('Institution Admin', 'Teacher', 'Platform Admin'), courseController.createCourse);
router.put('/:id', authorizeRoles('Institution Admin', 'Teacher', 'Platform Admin'), courseController.updateCourse);
router.delete('/:id', authorizeRoles('Institution Admin', 'Teacher', 'Platform Admin'), courseController.deleteCourse);

export default router;
