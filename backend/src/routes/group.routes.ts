import { Router } from 'express';
import * as groupController from '../controllers/group.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { upload } from '../middlewares/upload.middleware';

const router = Router();

router.use(authenticate);

router.get('/', groupController.getGroups);
router.post('/', (req, res, next) => {
    upload.single('avatar')(req, res, (err) => {
        if (err) {
            console.error('Upload Error:', err);
            return res.status(400).json({ 
                success: false, 
                message: 'Image upload failed. Please check your Cloudinary credentials or file type.' 
            });
        }
        next();
    });
}, groupController.createGroup);
router.get('/institution', groupController.getInstitutionGroups);
router.get('/search', groupController.searchGroups);
router.get('/link/:link', groupController.getGroupByLink);
router.get('/:id', groupController.getGroupById);
router.post('/:id/join', groupController.joinGroup);
router.get('/:id/messages', groupController.getMessages);
router.post('/:id/messages', upload.single('file'), groupController.sendMessage);
router.post('/:id/read', groupController.markAsRead);
router.post('/:id/mute', groupController.muteGroup);
router.post('/:id/archive', groupController.archiveGroup);
router.post('/:id/pin', groupController.pinGroup);
router.post('/:id/leave', groupController.leaveGroup);
router.delete('/:id', groupController.deleteGroup);
router.post('/report', groupController.reportGroup);
router.post('/:id/requests/:userId/respond', groupController.respondToGroupRequest);
router.put('/:id', groupController.updateGroupSettings);
router.post('/:id/admins', groupController.manageAdmin);
router.post('/:id/members/:userId/remove', groupController.removeMember);
router.delete('/:id/messages/:messageId', groupController.deleteGroupMessage);

export default router;
