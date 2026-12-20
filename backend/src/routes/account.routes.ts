import { Router } from 'express';
import * as accountController from '../controllers/account.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { ValidateRequest } from '../middlewares/validate.middleware';
import { ageRules, agreed } from '../validators/auth.validator';

const router = Router();

router.use(authenticate);

router.post('/delete', accountController.initiateDeletion);
router.post('/cancel-delete', accountController.cancelDeletion);
router.get('/deletion-info', accountController.getDeletionInfo);
router.put('/age', ...ageRules(), agreed(), ValidateRequest, accountController.setAge);

export default router;
