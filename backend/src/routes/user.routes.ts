import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { ValidateRequest } from '../middlewares/validate.middleware';
import { given, newPassword } from '../validators/auth.validator';

const router = Router();

router.get('/check-username', userController.checkUsername);

router.use(authenticate);

router.get('/profile', userController.getProfile);
import { uploadAvatar } from '../utils/cloudinary';
router.put('/profile', uploadAvatar.fields([{ name: 'avatar', maxCount: 1 }, { name: 'coverImage', maxCount: 1 }]), userController.updateProfile);
router.put('/password', given('oldPassword', 'Current password'), newPassword('newPassword'), ValidateRequest, userController.updatePassword);

export default router;
