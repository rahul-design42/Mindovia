import { Router } from 'express';
import * as caController from '../controllers/currentAffairs.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/', caController.getCurrentAffairs);
router.get('/:id', caController.getCurrentAffairById);
router.post('/', authorizeRoles('Platform Admin'), caController.createCurrentAffair);
router.put('/:id', authorizeRoles('Platform Admin'), caController.updateCurrentAffair);
router.delete('/:id', authorizeRoles('Platform Admin'), caController.deleteCurrentAffair);

export default router;
