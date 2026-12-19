import { Router } from 'express';
import * as resourceController from '../controllers/resource.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.post('/', resourceController.createResource);
router.get('/', resourceController.getResources);

export default router;
