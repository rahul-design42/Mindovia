import { Request, Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { ChatService } from '../modules/chat/chat.service';
import { NotifyService } from '../services/notify.service';
import { PushService } from '../services/push.service';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import { deleteFileByUrl, deleteImageByUrl, uploadAvatar, uploadFile } from '../utils/cloudinary';

/** Messaging, under `/api/chat`. All the rules are in `modules/chat/chat.service.ts`. */
const router = Router();
router.use(authenticate);

const send = (work: (req: Request) => Promise<unknown>, message = 'Done', status = 200) =>
    asyncHandler(async (req, res) => {
        try {
            res.status(status).json(new ApiResponse(status, (await work(req)) ?? null, message));
        } catch (e) {
            // What was uploaded with a refused request is not kept.
            const files = [...(Array.isArray(req.files) ? req.files : []), ...(req.file ? [req.file] : [])];
            await Promise.all(files.map((f) => (f.fieldname === 'avatar' ? deleteImageByUrl(f.path) : deleteFileByUrl(f.path))));
            throw e;
        }
    });
const me = (req: Request) => req.user.id as string;

router.get('/conversations', send((req) => ChatService.list(me(req))));
router.get('/unread', send(async (req) => ({ ...(await ChatService.unread(me(req))), notifications: await NotifyService.unread(me(req)) })));
router.get('/people', send((req) => ChatService.people(me(req), req.query.q)));
router.get('/settings', send((req) => ChatService.settings(me(req))));
router.put('/settings', send((req) => ChatService.settings(me(req), req.body)));
router.get('/blocks', send((req) => ChatService.blocked(me(req))));
router.put('/blocks/:userId', send((req) => ChatService.block(me(req), req.params.userId, true)));
router.delete('/blocks/:userId', send((req) => ChatService.block(me(req), req.params.userId, false)));

router.post('/conversations/direct', send((req) => ChatService.startDirect(me(req), req.body.userId)));
router.post('/conversations/group', uploadAvatar.single('avatar'), send((req) => ChatService.createGroup(me(req), req.body, req.file?.path), 'Group made', 201));
router.get('/conversations/:id', send((req) => ChatService.detail(req.params.id, me(req))));
router.patch(
    '/conversations/:id',
    uploadAvatar.single('avatar'),
    send((req) => ChatService.updateGroup(req.params.id, me(req), req.body, req.file?.path ?? (String(req.body.removeAvatar) === 'true' ? '' : undefined)))
);
router.delete('/conversations/:id', send((req) => ChatService.clear(req.params.id, me(req))));
router.post('/conversations/:id/accept', send((req) => ChatService.accept(req.params.id, me(req))));
router.post('/conversations/:id/decline', send((req) => ChatService.decline(req.params.id, me(req))));
router.put('/conversations/:id/mute', send((req) => ChatService.mute(req.params.id, me(req), req.body.until)));
router.post('/conversations/:id/read', send((req) => ChatService.read(req.params.id, me(req), req.body.seq)));
router.post('/conversations/:id/members', send((req) => ChatService.addMembers(req.params.id, me(req), req.body.userIds)));
router.patch('/conversations/:id/members/:userId', send((req) => ChatService.setRole(req.params.id, me(req), req.params.userId, req.body.role)));
router.delete('/conversations/:id/members/:userId', send((req) => ChatService.removeMember(req.params.id, me(req), req.params.userId)));

router.get('/conversations/:id/messages', send((req) => ChatService.messages(req.params.id, me(req), req.query)));
router.post(
    '/conversations/:id/messages',
    uploadFile.array('files', 5),
    send((req) => ChatService.send(req.params.id, me(req), req.body, Array.isArray(req.files) ? req.files : []), 'Sent', 201)
);
router.patch('/messages/:id', send((req) => ChatService.edit(req.params.id, me(req), req.body.text)));
router.delete('/messages/:id', send((req) => ChatService.remove(req.params.id, me(req), req.query.for === 'everyone')));

export default router;

/** What is under the bell, under `/api/notifications`. */
export const notificationRoutes = Router();
notificationRoutes.use(authenticate);
notificationRoutes.get('/', send((req) => NotifyService.list(me(req), req.query.before as string | undefined)));
notificationRoutes.post('/read', send((req) => NotifyService.read(me(req), req.body.ids)));
// This phone's address for notifications while the app is closed. It lives and dies with the session.
notificationRoutes.put('/push', send((req) => PushService.register(req.sessionId, req.body.token)));
notificationRoutes.delete('/push', send((req) => PushService.unregister(req.sessionId)));
