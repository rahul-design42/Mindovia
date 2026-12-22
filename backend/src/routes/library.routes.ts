import { Request, Response, Router } from 'express';
import multer from 'multer';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';
import { Library } from '../modules/library/library.service';
import { pictureFile } from '../modules/library/papers';
import { uploadPaperToFirestore } from '../modules/library/upload';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

/** Past papers: /api/library. Taking one goes through /api/exams, like every exam. */
const router = Router();

const jsonFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1_000_000, files: 1, fields: 4, fieldSize: 1_000_000 },
}).single('file');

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

// Platform Admin: upload or replace a single past paper JSON directly in Firestore.
// Accepts multipart/form-data with either a `.json` file (`file`) or a JSON string (`paper`).
router.post('/admin/upload', authorizeRoles('Platform Admin'), jsonFile, send(async (r) => {
  const raw = r.file ? r.file.buffer.toString('utf8') : typeof r.body?.paper === 'string' ? r.body.paper : '';
  if (!raw.trim()) throw new ApiError(400, 'Upload a .json file or paste the paper JSON.');
  return uploadPaperToFirestore(raw);
}, 201));

router.get('/', send((r) => Library.list(me(r))));
router.post('/:id', send((r) => Library.add(me(r), r.params.id), 201));

export default router;
