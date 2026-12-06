import { Router } from 'express';
import * as caController from '../controllers/currentAffairs.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/', caController.getCurrentAffairs);
router.get('/:id', caController.getCurrentAffairById);
router.post('/', authorizeRoles('Institution Admin', 'Teacher', 'Platform Admin'), caController.createCurrentAffair);
router.put('/:id', authorizeRoles('Institution Admin', 'Teacher', 'Platform Admin'), caController.updateCurrentAffair);
router.delete('/:id', authorizeRoles('Institution Admin', 'Teacher', 'Platform Admin'), caController.deleteCurrentAffair);

export default router;
