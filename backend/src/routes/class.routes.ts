import { Router } from 'express';
import * as classController from '../controllers/class.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.post('/', authorizeRoles('Institution Admin', 'Teacher', 'Platform Admin'), classController.createClass);
router.get('/', classController.getClasses);
router.get('/:id', classController.getClassById);

export default router;
