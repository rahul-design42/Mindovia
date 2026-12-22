import { Request, Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middlewares/auth.middleware';
import { requireAdmin } from '../middlewares/rbac.middleware';
import { AdminService } from '../modules/admin/admin.service';
import { Platform } from '../modules/admin/platform.service';
import { userFromToken } from '../services/auth.service';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

const send = (work: (req: Request) => Promise<unknown>, message = 'Done', status = 200) =>
    asyncHandler(async (req, res) => {
        res.status(status).json(new ApiResponse(status, (await work(req)) ?? null, message));
    });
const me = (req: Request) => req.user.id as string;

/** Platform admin tools, under `/api/admin`. Every route is for platform admins only. The rules are in `modules/admin/admin.service.ts`. */
const router = Router();
router.use(authenticate, requireAdmin);

router.get('/overview', send(() => AdminService.overview()));
router.get('/activity', send(() => AdminService.activity()));

router.get('/users', send((req) => AdminService.users(req.query)));
router.get('/users/:id', send((req) => AdminService.user(req.params.id, me(req))));
router.post('/users/:id/suspend', send((req) => AdminService.suspendUser(me(req), req.params.id, req.body.reason)));
router.post('/users/:id/restore', send((req) => AdminService.restoreUser(me(req), req.params.id)));
router.post('/users/:id/sign-out', send((req) => AdminService.signOutUser(me(req), req.params.id)));
router.put('/users/:id/admin', send((req) => AdminService.setAdmin(me(req), req.params.id, req.body.on === true)));

router.get('/institutions', send((req) => AdminService.institutions(req.query)));
router.get('/institutions/:id', send((req) => AdminService.institution(req.params.id)));
router.post('/institutions/:id/suspend', send((req) => AdminService.suspendInstitution(me(req), req.params.id, req.body.reason)));
router.post('/institutions/:id/restore', send((req) => AdminService.restoreInstitution(me(req), req.params.id)));

router.get('/exams', send((req) => AdminService.exams(req.query)));
router.post('/exams/:id/remove', send((req) => AdminService.blockExam(me(req), req.params.id, true, req.body.reason)));
router.post('/exams/:id/restore', send((req) => AdminService.blockExam(me(req), req.params.id, false)));

router.get('/reports', send((req) => AdminService.reports(req.query)));
router.post('/reports/:id/resolve', send((req) => AdminService.resolveReport(me(req), req.params.id, req.body.action, req.body.reason)));

router.get('/errors', send((req) => AdminService.errors(req.query)));
router.put('/errors/:id', send((req) => AdminService.setError(req.params.id, req.body.status)));
router.delete('/errors/:id', send((req) => AdminService.removeError(req.params.id)));

router.get('/settings', send(() => AdminService.settings()));
router.put('/settings', send((req) => AdminService.saveSettings(me(req), req.body)));
router.post('/announce', send((req) => AdminService.announce(me(req), req.body), 'Sent', 201));

export default router;

/** `/api/app`: what the app asks when it opens. No sign-in needed. */
export const appRoutes = Router();
appRoutes.get('/status', send((req) => Platform.status(req.query.version)));

/**
 * `/api/errors`: the app tells the server about an error on someone's device. Signed in or not.
 * Tightly limited, since anyone can call it.
 */
export const errorRoutes = Router();
errorRoutes.post(
    '/',
    rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false }),
    send(async (req) => {
        const [scheme, token] = (req.headers.authorization || '').split(' ');
        const found = scheme === 'Bearer' && token ? await userFromToken(token) : null;
        await Platform.recordError('app', req.body ?? {}, found?.user.id);
    }, 'Thank you', 201)
);

/** `/api/reports`: a person reports someone, a message or an institution. */
export const reportRoutes = Router();
reportRoutes.post('/', authenticate, send((req) => Platform.report(me(req), req.body), 'Thank you. We will look at it.', 201));

/**
 * While the app is closed for maintenance, only platform admins get through. Signing in and out, the status
 * question and error reports stay open, so an admin can still get in and the app can explain itself.
 */
const ALWAYS = ['/api/app/status', '/api/auth/login', '/api/auth/logout', '/api/errors'];
export const maintenanceGate = asyncHandler(async (req, res, next) => {
    const settings = await Platform.settings();
    if (!settings.maintenance || ALWAYS.includes(req.originalUrl.split('?')[0])) return next();
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    const found = scheme === 'Bearer' && token ? await userFromToken(token) : null;
    if (found?.user.globalRole === 'Platform Admin') return next();
    res.status(503).json({ success: false, maintenance: true, message: settings.maintenanceMessage || 'Mindoviaa is being updated. Please come back soon.', errors: [] });
});
