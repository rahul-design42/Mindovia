import { Router } from 'express';
import * as resourceController from '../controllers/resource.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.post('/', authorizeRoles('Institution Admin', 'Teacher', 'Platform Admin'), resourceController.createResource);
router.get('/', resourceController.getResources);

export default router;
