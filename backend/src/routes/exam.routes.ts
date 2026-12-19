import { Request, Response, Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { ExamEngine as E } from '../modules/exam/services/exam-engine.service';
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

// Lists. These come before '/:id' so their names are not read as ids.
router.get('/mine', send((r) => E.mine(me(r))));
router.get('/audiences', send((r) => E.audiences(me(r))));
router.get('/attempts', send((r) => E.history(me(r))));
router.get('/space/:institutionId', send((r) => E.forSpace(r.params.institutionId, me(r))));

// An attempt.
router.get('/attempts/:attemptId', send((r) => E.paper(r.params.attemptId, me(r))));
router.put('/attempts/:attemptId/answers/:questionId', send((r) => E.saveAnswer(r.params.attemptId, r.params.questionId, me(r), r.body)));
router.post('/attempts/:attemptId/events', send((r) => E.noteEvent(r.params.attemptId, me(r), r.body)));
router.post('/attempts/:attemptId/submit', send((r) => E.submit(r.params.attemptId, me(r))));
router.get('/attempts/:attemptId/result', send((r) => E.result(r.params.attemptId, me(r))));
router.get('/attempts/:attemptId/solutions', send((r) => E.solutions(r.params.attemptId, me(r))));
router.get('/attempts/:attemptId/evaluation', send((r) => E.toEvaluate(r.params.attemptId, me(r))));
router.put('/attempts/:attemptId/evaluation/:questionId', send((r) => E.evaluate(r.params.attemptId, r.params.questionId, me(r), r.body)));

// Making an exam.
router.post('/', send((r) => E.create(me(r), r.body), 201));
router.get('/:id/edit', send((r) => E.forEditing(r.params.id, me(r))));
router.patch('/:id', send((r) => E.update(r.params.id, me(r), r.body)));
router.delete('/:id', send((r) => E.remove(r.params.id, me(r))));
router.post('/:id/sections', send((r) => E.addSection(r.params.id, me(r), r.body), 201));
router.put('/:id/sections/order', send((r) => E.orderSections(r.params.id, me(r), r.body.ids)));
router.put('/:id/sections/:sectionId/questions/order', send((r) => E.orderQuestions(r.params.id, r.params.sectionId, me(r), r.body.ids)));
router.patch('/:id/sections/:sectionId', send((r) => E.renameSection(r.params.id, r.params.sectionId, me(r), r.body)));
router.delete('/:id/sections/:sectionId', send((r) => E.removeSection(r.params.id, r.params.sectionId, me(r))));
router.post('/:id/questions', send((r) => E.addQuestion(r.params.id, me(r), r.body), 201));
router.patch('/:id/questions/:questionId', send((r) => E.updateQuestion(r.params.id, r.params.questionId, me(r), r.body)));
router.delete('/:id/questions/:questionId', send((r) => E.removeQuestion(r.params.id, r.params.questionId, me(r))));
router.post('/:id/publish', send((r) => E.publish(r.params.id, me(r), r.body)));
router.post('/:id/unpublish', send((r) => E.unpublish(r.params.id, me(r))));
router.post('/:id/copy', send((r) => E.copy(r.params.id, me(r)), 201));

// Taking it, and what teachers see.
router.get('/:id', send((r) => E.summary(r.params.id, me(r))));
router.post('/:id/attempts', send((r) => E.start(r.params.id, me(r)), 201));
router.get('/:id/attempts', send((r) => E.history(me(r), r.params.id)));
router.get('/:id/submissions', send((r) => E.submissions(r.params.id, me(r))));
router.post('/:id/release', send((r) => E.release(r.params.id, me(r))));

export default router;
