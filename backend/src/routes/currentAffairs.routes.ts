import { Router } from 'express';
import * as caController from '../controllers/currentAffairs.controller';

const router = Router();

router.get('/', caController.getCurrentAffairs);
router.get('/:id', caController.getCurrentAffairById);
router.post('/', caController.createCurrentAffair);
router.put('/:id', caController.updateCurrentAffair);
router.delete('/:id', caController.deleteCurrentAffair);

export default router;
