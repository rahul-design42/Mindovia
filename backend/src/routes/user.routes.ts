import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { requireAdmin } from '../middlewares/rbac.middleware';
import { ValidateRequest } from '../middlewares/validate.middleware';
import { given, newPassword } from '../validators/auth.validator';

const router = Router();

router.get('/check-username', userController.checkUsername);

router.use(authenticate);

router.get('/profile', userController.getProfile);
import { uploadAvatar } from '../utils/cloudinary';
router.put('/profile', uploadAvatar.fields([{ name: 'avatar', maxCount: 1 }, { name: 'coverImage', maxCount: 1 }]), userController.updateProfile);
router.put('/password', given('oldPassword', 'Current password'), newPassword('newPassword'), ValidateRequest, userController.updatePassword);
router.get('/dashboard', userController.getDashboard);
router.get('/stats', userController.getStats);
router.get('/search', userController.searchUsers);
router.get('/institution', userController.getInstitutionUsers);
router.get('/username/:username', userController.getUserByUsername);
router.get('/progress', userController.getProgress);
router.get('/badges', userController.getBadges);
router.get('/streak', userController.getStreak);

// Admin Routes
router.get('/admin/all', requireAdmin, userController.getAllUsersAdmin);
router.get('/admin/dashboard-stats', requireAdmin, userController.getAdminDashboardStats);
router.get('/admin/:id', requireAdmin, userController.getUserDetailsAdmin);
router.put('/admin/:id/role', requireAdmin, userController.updateUserRoleAdmin);

export default router;
