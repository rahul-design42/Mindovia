import { Request, Response, Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { AttendanceService as A } from '../services/attendance.service';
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

router.get('/space/:id', send((req) => A.overview(id(req), req.user.id), 'Attendance'));
router.put('/space/:id/rules', send((req) => A.saveRules(id(req), req.user.id, req.body ?? {}), 'Saved'));
/** A student's own record, or (staff) one student's. */
router.get('/space/:id/record', send((req) => A.record(id(req), req.user.id, String(req.query.student || req.user.id), req.query.month), 'Attendance'));
router.get('/class/:id', send((req) => A.sheet(id(req), req.user.id, req.query.day, req.query.subject), 'Attendance'));
router.put('/class/:id', send((req) => A.save(id(req), req.user.id, req.body ?? {}), 'Attendance saved'));
router.put('/class/:id/min', send((req) => A.saveMin(id(req), req.user.id, req.body ?? {}), 'Saved'));
router.get('/class/:id/report', send(async (req) => {
  const { sheets: _sheets, ...report } = await A.report(id(req), req.user.id, req.query.month, req.query.from, req.query.to, req.query.subject);
  return report;
}, 'Report'));
router.post('/class/:id/download', send(async (req) => {
  await A.report(id(req), req.user.id, req.body?.month, req.body?.from, req.body?.to, req.body?.subjectId);
  return downloadLink({
    what: 'attendance', id: id(req), userId: req.user.id,
    more: {
      month: String(req.body?.month ?? ''),
      from: String(req.body?.from ?? ''),
      to: String(req.body?.to ?? ''),
      subjectId: String(req.body?.subjectId ?? '')
    }
  });
}, 'Link made'));

export default router;
