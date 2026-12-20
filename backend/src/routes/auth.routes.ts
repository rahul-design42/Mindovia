import { Router } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import * as auth from '../controllers/auth.controller';
import { wrongTriesLimit } from '../middlewares/limits.middleware';
import { authenticate } from '../middlewares/auth.middleware';
import { ValidateRequest as check } from '../middlewares/validate.middleware';
import { code, email, given, newPassword, registerRules, token } from '../validators/auth.validator';

const router = Router();

/** Stops password guessing against one account without locking out a whole school that shares an address. */
const guessLimit = (field: string) => rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip || '')}|${String(req.body?.[field] ?? '').trim().toLowerCase()}`,
  message: { success: false, message: 'Too many tries. Please wait 15 minutes.' }
});

router.post('/register', registerRules, check, auth.register);
router.post('/verify-email', token('verifyToken'), code(), check, auth.verifyEmail);
router.post('/resend-code', token('verifyToken'), check, auth.resendCode);
router.post('/login', given('identifier', 'Email or username'), given('password', 'Password'), check, wrongTriesLimit, guessLimit('identifier'), auth.login);
router.post('/forgot-password', email(), check, auth.forgotPassword);
router.post('/check-reset-code', email(), code(), check, wrongTriesLimit, guessLimit('email'), auth.checkResetCode);
router.post('/reset-password', token('resetToken'), newPassword(), check, auth.resetPassword);

router.use(authenticate);
router.post('/logout', auth.logout);
router.post('/logout-others', auth.logoutOthers);
router.get('/sessions', auth.sessions);

export default router;
