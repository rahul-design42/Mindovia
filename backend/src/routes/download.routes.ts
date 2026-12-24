import { Request, Response, Router } from 'express';
import User from '../models/User';
import { Insight } from '../modules/exam/services/insight.service';
import { AttendanceService } from '../services/attendance.service';
import { FeesService } from '../services/fees.service';
import ApiError from '../utils/ApiError';
import asyncHandler from '../utils/asyncHandler';
import { type Download, readDownload } from '../utils/download';

/** /api/downloads/<link>: files for a phone's browser. Each maker checks again that the person may have it. */
const MAKERS: Record<string, (d: Download) => Promise<{ name: string; body: string | Buffer; type?: string; ext?: string }>> = {
  exam: (d) => Insight.file(d.id, d.userId),
  attendance: (d) => AttendanceService.file(d.id, d.userId, d.more?.month, d.more?.from, d.more?.to, d.more?.subjectId),
  fees: (d) => FeesService.file(d.id, d.userId),
  receipt: (d) => FeesService.page(d.id, d.userId)
};

const router = Router();
router.get('/:link', asyncHandler(async (req: Request, res: Response) => {
  const wanted = readDownload(req.params.link);
  const make = wanted && Object.prototype.hasOwnProperty.call(MAKERS, wanted.what) ? MAKERS[wanted.what] : null;
  if (!wanted || !make) throw new ApiError(404, 'This link has ended. Download it again from the app.');
  if (!(await User.exists({ _id: wanted.userId, suspendedAt: null, deletionStatus: 'Active' }))) throw new ApiError(404, 'This link has ended.');
  const file = await make(wanted);
  if (file.type === 'text/html') {
    // A page to read and print. Nothing in it can run.
    res.set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" });
    res.send(file.body);
    return;
  }
  const ext = file.ext || 'csv';
  const contentType = file.type || 'text/csv; charset=utf-8';
  const name = `${file.name.replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim().slice(0, 80) || 'Mindoviaa'}.${ext}`;
  res.set({
    'Content-Type': contentType, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    'Content-Disposition': `attachment; filename="${name.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}`
  });
  res.send(file.body);
}));

export default router;
