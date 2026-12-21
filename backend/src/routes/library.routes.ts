import { Request, Response, Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { Library } from '../modules/library/library.service';
import { pictureFile } from '../modules/library/papers';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

/** Past papers: /api/library. Taking one goes through /api/exams, like every exam. */
const router = Router();

// Before the sign-in check: a picture in the app is asked for without one. These are published papers, the same for all.
router.get('/pictures/:paper/:file', asyncHandler(async (req: Request, res: Response) => {
  const data = await pictureFile(req.params.paper, req.params.file);
  // The address holds the version of the paper, so what is behind it never changes.
  res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable', 'Cross-Origin-Resource-Policy': 'cross-origin' }).send(data);
}));

router.use(authenticate);
const send = (work: (req: Request) => Promise<unknown>, status = 200) =>
  asyncHandler(async (req: Request, res: Response) => {
    res.status(status).json(new ApiResponse(status, (await work(req)) ?? null, 'OK'));
  });
const me = (req: Request) => req.user.id as string;

router.get('/', send((r) => Library.list(me(r))));
router.post('/:id', send((r) => Library.add(me(r), r.params.id), 201));

export default router;
