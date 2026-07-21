import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { uploadAvatar } from '../utils/cloudinary';

const router = Router();

router.post('/register', uploadAvatar.fields([{ name: 'avatar', maxCount: 1 }, { name: 'logo', maxCount: 1 }, { name: 'banner', maxCount: 1 }]), authController.register);
router.post('/login', authController.login);
router.post('/send-otp', authController.sendOtp);
router.post('/verify-otp', authController.verifyOtp);
router.post('/refresh-token', authController.refreshToken);
router.post('/logout', authController.logout);
router.post('/logout-others', authController.logoutOthers);

export default router;
