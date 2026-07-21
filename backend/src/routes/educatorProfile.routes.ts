import { Router } from 'express';
import * as educatorProfileController from '../controllers/educatorProfile.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { uploadAvatar } from '../utils/cloudinary';

const router = Router();

router.use(authenticate);

router.get('/me', educatorProfileController.getMyProfile);
router.post('/', uploadAvatar.fields([{ name: 'profileImage', maxCount: 1 }, { name: 'coverImage', maxCount: 1 }]), educatorProfileController.upsertProfile);
router.patch('/', uploadAvatar.fields([{ name: 'profileImage', maxCount: 1 }, { name: 'coverImage', maxCount: 1 }]), educatorProfileController.upsertProfile);
router.delete('/me', educatorProfileController.deleteMyProfile);

router.get('/:id', educatorProfileController.getProfileById);
router.get('/user/:userId', educatorProfileController.getProfileByUserId);

export default router;
