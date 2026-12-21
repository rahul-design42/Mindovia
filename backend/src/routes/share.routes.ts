import { Request, Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { ChatService } from '../modules/chat/chat.service';
import { Share } from '../modules/share/share.service';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

const send = (work: (req: Request) => Promise<unknown>, status = 200) =>
    asyncHandler(async (req, res) => {
        res.status(status).json(new ApiResponse(status, (await work(req)) ?? null, 'Done'));
    });
const me = (req: Request) => req.user.id as string;

/** Sending something of the app over the chat, under `/api/share`. */
const router = Router();
router.use(authenticate);
router.get('/', send((req) => Share.mine(me(req))));
router.post('/', send((req) => ChatService.share(me(req), req.body), 201));
// What a message shares: looking at it, and making one's own copy.
router.get('/messages/:id', send(async (req) => Share.look(await ChatService.sharedIn(req.params.id, me(req)), me(req))));
router.post('/messages/:id', send(async (req) => Share.add(await ChatService.sharedIn(req.params.id, me(req)), me(req)), 201));
export default router;

/** Homework, notes and lectures a person added from a chat, under `/api/saved`. */
export const savedRoutes = Router();
savedRoutes.use(authenticate);
savedRoutes.get('/', send((req) => Share.saved(me(req))));
savedRoutes.get('/:id', send((req) => Share.savedOne(me(req), req.params.id)));
savedRoutes.patch('/:id', send((req) => Share.setDone(me(req), req.params.id, req.body.done)));
savedRoutes.delete('/:id', send((req) => Share.unsave(me(req), req.params.id)));
