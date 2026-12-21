import { NextFunction, Request, Response, Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { authenticate } from '../middlewares/auth.middleware';
import { ExamEngine as E } from '../modules/exam/services/exam-engine.service';
import { isLibraryAttempt, isPaper, Library } from '../modules/library/library.service';
import { Insight } from '../modules/exam/services/insight.service';
import { deleteFileByUrl, uploadPictures } from '../utils/cloudinary';
import { downloadLink } from '../utils/download';
import { importPaper } from '../modules/exam/import/import.service';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

/** The exam engine: /api/exams. Who may call what is decided in the service, per exam and per attempt. */
const router = Router();
router.use(authenticate);

const send = (work: (req: Request) => Promise<unknown>, status = 200) =>
  asyncHandler(async (req: Request, res: Response) => {
    res.status(status).json(new ApiResponse(status, (await work(req)) ?? null, 'OK'));
  });
const me = (req: Request) => req.user.id as string;
/** Past papers are taken like any other exam, but are kept elsewhere: which of the two an exam or an attempt belongs to shows in its id. */
const ofExam = <T>(r: Request, paper: (id: string) => T, exam: (id: string) => T) => (isPaper(r.params.id) ? paper : exam)(r.params.id);
const ofAttempt = (r: Request) => (isLibraryAttempt(r.params.attemptId) ? Library : E);

// Lists. These come before '/:id' so their names are not read as ids.
router.get('/mine', send(async (r) => [...(await Library.mine(me(r))), ...(await E.mine(me(r)))]));
router.get('/audiences', send((r) => E.audiences(me(r))));
router.get('/attempts', send(async (r) => {
  const [own, past] = await Promise.all([E.history(me(r)), Library.history(me(r))]);
  return { title: '', attempts: [...own.attempts, ...past.attempts].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 200) };
}));
router.get('/space/:institutionId', send((r) => E.forSpace(r.params.institutionId, me(r))));

// An attempt.
router.get('/attempts/:attemptId', send((r) => ofAttempt(r).paper(r.params.attemptId, me(r))));
router.get('/attempts/:attemptId/clock', send((r) => ofAttempt(r).clock(r.params.attemptId, me(r))));
router.put('/attempts/:attemptId/answers/:questionId', send((r) => ofAttempt(r).saveAnswer(r.params.attemptId, r.params.questionId, me(r), r.body)));
router.post('/attempts/:attemptId/events', send((r) => E.noteEvent(r.params.attemptId, me(r), r.body)));
router.post('/attempts/:attemptId/submit', send((r) => ofAttempt(r).submit(r.params.attemptId, me(r))));
router.get('/attempts/:attemptId/result', send((r) => ofAttempt(r).result(r.params.attemptId, me(r))));
router.get('/attempts/:attemptId/solutions', send((r) => ofAttempt(r).solutions(r.params.attemptId, me(r))));
router.get('/attempts/:attemptId/evaluation', send((r) => ofAttempt(r).toEvaluate(r.params.attemptId, me(r))));
router.put('/attempts/:attemptId/evaluation/:questionId', send((r) => ofAttempt(r).evaluate(r.params.attemptId, r.params.questionId, me(r), r.body)));

// A question paper in PDF. It is read in memory and not kept.
const paperFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => (file.mimetype === 'application/pdf' ? cb(null, true) : cb(new ApiError(400, 'Use a PDF.')))
}).single('file');
const importLimit = rateLimit({
  windowMs: 60 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, keyGenerator: (r) => String((r as Request).user.id),
  message: { success: false, message: 'That is a lot of papers. Please try again in an hour.' }
});
router.post('/import', importLimit, paperFile, send((r) => importPaper(me(r), r.file), 201));

// Making an exam.
router.post('/', send((r) => E.create(me(r), r.body), 201));
router.get('/:id/edit', send((r) => E.forEditing(r.params.id, me(r))));
router.patch('/:id', send((r) => E.update(r.params.id, me(r), r.body)));
router.delete('/:id', send((r) => ofExam(r, (id) => Library.remove(me(r), id), (id) => E.remove(id, me(r)))));
router.post('/:id/sections', send((r) => E.addSection(r.params.id, me(r), r.body), 201));
router.put('/:id/sections/order', send((r) => E.orderSections(r.params.id, me(r), r.body.ids)));
router.put('/:id/sections/:sectionId/questions/order', send((r) => E.orderQuestions(r.params.id, r.params.sectionId, me(r), r.body.ids)));
router.patch('/:id/sections/:sectionId', send((r) => E.renameSection(r.params.id, r.params.sectionId, me(r), r.body)));
router.delete('/:id/sections/:sectionId', send((r) => E.removeSection(r.params.id, r.params.sectionId, me(r))));
// A question comes as JSON, or with its pictures as a form whose field `question` holds that JSON.
const pictures = uploadPictures.fields([{ name: 'image', maxCount: 1 }, { name: 'passage', maxCount: 1 }, ...Array.from({ length: 8 }, (_, i) => ({ name: `option${i}`, maxCount: 1 }))]);
const withPictures = (work: (req: Request, body: any, sent: any) => Promise<unknown>, status = 200) =>
  send(async (req) => {
    const sent = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
    try {
      let body = req.body;
      if (typeof body?.question === 'string') {
        try {
          body = JSON.parse(body.question);
        } catch {
          throw new ApiError(400, 'Bad request');
        }
      }
      return await work(req, body ?? {}, sent);
    } catch (e) {
      await Promise.all(Object.values(sent).flat().map((f) => deleteFileByUrl(f.path)));
      throw e;
    }
  }, status);
// Before anything is uploaded: only the owner of a draft may add to it.
const ownDraft = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  await E.mustBeMyDraft(req.params.id, me(req));
  next();
});
router.post('/:id/questions', ownDraft, pictures, withPictures((r, body, sent) => E.addQuestion(r.params.id, me(r), body, sent), 201));
router.patch('/:id/questions/:questionId', ownDraft, pictures, withPictures((r, body, sent) => E.updateQuestion(r.params.id, r.params.questionId, me(r), body, sent)));
router.put('/:id/questions/:questionId/check', send((r) => E.checkQuestion(r.params.id, r.params.questionId, me(r), r.body)));
router.put('/:id/questions/:questionId/key', send((r) => E.correctKey(r.params.id, r.params.questionId, me(r), r.body)));
router.put('/:id/marks', send((r) => E.markAll(r.params.id, me(r), r.body)));
router.delete('/:id/questions/:questionId', send((r) => E.removeQuestion(r.params.id, r.params.questionId, me(r))));
router.post('/:id/publish', send((r) => E.publish(r.params.id, me(r), r.body)));
router.post('/:id/unpublish', send((r) => E.unpublish(r.params.id, me(r))));
router.post('/:id/copy', send((r) => ofExam<Promise<unknown>>(r, (id) => Library.copy(me(r), id), (id) => E.copy(id, me(r))), 201));

// Taking it, and what teachers see.
router.get('/:id', send((r) => ofExam<Promise<unknown>>(r, (id) => Library.summary(id, me(r)), (id) => E.summary(id, me(r)))));
router.post('/:id/attempts', send((r) => ofExam<Promise<unknown>>(r, (id) => Library.start(id, me(r)), (id) => E.start(id, me(r))), 201));
router.get('/:id/attempts', send((r) => ofExam<Promise<unknown>>(r, (id) => Library.history(me(r), id), (id) => E.history(me(r), id))));
router.get('/:id/submissions', send((r) => E.submissions(r.params.id, me(r))));
router.get('/:id/analysis', send((r) => Insight.analysis(r.params.id, me(r))));
router.post('/:id/download', send(async (r) => {
  await E.staffExam(r.params.id, me(r));
  return downloadLink({ what: 'exam', id: r.params.id, userId: me(r) });
}));
router.put('/:id/students/:studentId/allowance', send((r) => E.allow(r.params.id, r.params.studentId, me(r), r.body)));
router.post('/:id/close', send((r) => E.close(r.params.id, me(r))));
router.post('/:id/release', send((r) => E.release(r.params.id, me(r))));

export default router;
