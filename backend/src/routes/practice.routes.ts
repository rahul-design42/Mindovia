import { Request, Response, Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { Learning as L } from '../modules/exam/services/learning.service';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

/** Personal learning: /api/practice. Everything is the caller's own. */
const router = Router();
router.use(authenticate);

const send = (work: (req: Request) => Promise<unknown>) =>
  asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json(new ApiResponse(200, (await work(req)) ?? null, 'OK'));
  });
const me = (req: Request) => req.user.id as string;

router.get('/', send((r) => L.practice(me(r))));
router.post('/session', send((r) => L.session(me(r), r.body)));
router.post('/answers', send((r) => L.answer(me(r), r.body)));
router.get('/revision', send((r) => L.revision(me(r))));
router.get('/progress', send((r) => L.progress(me(r))));
router.put('/bookmarks/:questionId', send((r) => L.bookmark(me(r), r.params.questionId, r.body)));

export default router;
