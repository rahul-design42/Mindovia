import rateLimit from 'express-rate-limit';
import { requireAdmin } from '../middlewares/rbac.middleware';
import { Router } from 'express';
import * as institutionController from '../controllers/institution.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

// Join codes are short, so limit how fast one person can try them.
router.use(['/join-info', '/join'], rateLimit({
    windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false,
    keyGenerator: (req) => req.user.id,
    message: { success: false, message: 'Too many codes tried. Please wait 15 minutes.' }
}));

// Creation
import { uploadAvatar } from '../utils/cloudinary';
router.post('/', uploadAvatar.fields([{ name: 'logo', maxCount: 1 }, { name: 'banner', maxCount: 1 }]), institutionController.createInstitution);

// Dashboard
router.get('/admin/review', requireAdmin, institutionController.listForReview);
router.post('/admin/:id/decision', requireAdmin, institutionController.decide);
router.get('/memberships', institutionController.getMemberships);
router.get('/mine', institutionController.getMyInstitution);

// Join (Must be above /:id)
router.get('/join-info', institutionController.validateJoinCode);
router.post('/join', institutionController.joinInstitution);
router.delete('/join-request', institutionController.withdrawJoinRequest);

router.get('/:id/dashboard', institutionController.getDashboardData);

// Basic CRUD
router.get('/:id', institutionController.getInstitution);
router.patch('/:id', uploadAvatar.fields([{ name: 'logo', maxCount: 1 }, { name: 'banner', maxCount: 1 }]), institutionController.updateInstitution);


// Settings
router.patch('/:id/settings', institutionController.updateSettings);

// Invitations
router.post('/:id/invitation/regenerate', institutionController.regenerateJoinCode);
router.patch('/:id/invitation/status', institutionController.toggleJoinCodeStatus);

// Join Requests
router.get('/:id/requests', institutionController.getRequests);
router.post('/:id/requests/:requestId/approve', institutionController.approveRequest);
router.post('/:id/requests/:requestId/reject', institutionController.rejectRequest);

// Membership Management
router.get('/:id/members', institutionController.getMembers);
router.delete('/:id/members/:memberId', institutionController.removeMember);
router.patch('/:id/members/:memberId/role', institutionController.updateMemberRole);

// Teacher Permissions
router.patch('/:id/members/:teacherId/permissions', institutionController.updateTeacherPermissions);

// Ownership
router.post('/:id/ownership/transfer', institutionController.transferOwnership);

// Calendar
router.get('/:id/calendar', institutionController.getCalendarEvents);
router.post('/:id/calendar', institutionController.createCalendarEvent);
router.delete('/:id/calendar/:eventId', institutionController.deleteCalendarEvent);

export default router;
