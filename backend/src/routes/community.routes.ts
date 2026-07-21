import { Router } from 'express';
import * as communityController from '../controllers/community.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

// Secure all community routes with authentication
router.use(authenticate);

import { upload } from '../middlewares/upload.middleware';

// Posts
router.get('/posts', communityController.getPosts);

// Chats moved to chat.routes.ts

// User Actions
router.get('/users/blocked', communityController.getBlockedUsers);
router.post('/users/:id/block', communityController.blockUser);
router.delete('/users/block/:userId', communityController.unblockUser);
router.post('/users/:id/report', communityController.reportUser);
router.get('/users/:id/profile', communityController.getUserProfile);

// Message Requests
router.get('/message-requests', communityController.getMessageRequests);
router.post('/message-requests/:id/accept', communityController.acceptMessageRequest);
router.post('/message-requests/:id/reject', communityController.rejectMessageRequest);

// Settings
router.get('/settings', communityController.getUserSettings);
router.put('/settings', communityController.updateUserSettings);

// Groups moved to group.routes.ts

export default router;
