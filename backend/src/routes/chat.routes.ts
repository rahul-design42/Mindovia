import { Router } from 'express';
import * as chatController from '../controllers/chat.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { upload } from '../middlewares/upload.middleware';

const router = Router();

router.use(authenticate);

router.get('/', chatController.getChats);
router.post('/', chatController.createChat);
router.get('/search', chatController.searchChats);
router.get('/:id/messages', chatController.getMessages);
router.post('/:id/messages', upload.single('file'), chatController.sendMessage);
router.post('/:id/read', chatController.markAsRead);
router.delete('/:id/messages/:messageId', chatController.deleteMessage);
router.delete('/:id', chatController.deleteChat);
router.post('/:id/mute', chatController.muteChat);
router.post('/:id/archive', chatController.archiveChat);
router.post('/block/:userId', chatController.blockUser);
router.post('/report', chatController.reportUser);
router.get('/requests', chatController.getMessageRequests);
router.post('/requests', chatController.createMessageRequest);
router.post('/requests/:id/respond', chatController.respondToRequest);

export default router;
