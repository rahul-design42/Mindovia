import { Request, Response, Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { FeesService as F } from '../services/fees.service';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import { downloadLink } from '../utils/download';

const router = Router();
router.use(authenticate);
const send = (make: (req: Request) => Promise<unknown>, message: string) =>
  asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json(new ApiResponse(200, await make(req), message));
  });
const id = (req: Request) => String(req.params.id);
const me = (req: Request) => String(req.user.id);

router.get('/space/:id', send((req) => F.overview(id(req), me(req)), 'Fees'));
router.put('/space/:id/account', send((req) => F.saveAccount(id(req), me(req), req.body ?? {}), 'Saved'));
router.get('/space/:id/mine', send((req) => F.mine(id(req), me(req)), 'Your fees'));
router.post('/space/:id/claims', send((req) => F.claim(id(req), me(req), req.body ?? {}), 'Sent to the institution'));
router.get('/space/:id/students/:studentId', send((req) => F.student(id(req), String(req.params.studentId), me(req)), 'Fees'));
router.post('/space/:id/payments', send((req) => F.record(id(req), me(req), req.body ?? {}), 'Payment saved'));
router.get('/class/:id', send((req) => F.classFees(id(req), me(req)), 'Fees'));
router.post('/class/:id/plans', send((req) => F.savePlan(id(req), null, me(req), req.body ?? {}), 'Fee made'));
router.post('/class/:id/remind', send((req) => F.remind(id(req), me(req)), 'Reminded'));
router.post('/class/:id/download', send(async (req) => {
  await F.classFees(id(req), me(req));
  return downloadLink({ what: 'fees', id: id(req), userId: me(req) });
}, 'Link made'));
router.put('/plans/:id', send((req) => F.savePlan('', id(req), me(req), req.body ?? {}), 'Fee saved'));
router.delete('/plans/:id', send((req) => F.removePlan(id(req), me(req)), 'Fee removed'));
router.put('/dues/:id', send((req) => F.adjust(id(req), me(req), req.body ?? {}), 'Saved'));
router.get('/payments/:id', send((req) => F.receipt(id(req), me(req)), 'Receipt'));
router.delete('/payments/:id', send((req) => F.withdraw(id(req), me(req)), 'Taken back'));
router.post('/payments/:id/decision', send((req) => F.decide(id(req), me(req), req.body ?? {}), 'Saved'));
router.post('/payments/:id/download', send(async (req) => {
  await F.receipt(id(req), me(req));
  return downloadLink({ what: 'receipt', id: id(req), userId: me(req) });
}, 'Link made'));

export default router;
