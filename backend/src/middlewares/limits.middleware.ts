import { Request } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { readSession } from '../utils/jwt';

/*
 * How many requests one caller may make.
 *
 * A signed-in person is counted by their account, so a class on one Wi-Fi does not share a limit. Only callers who
 * are not signed in are counted by network address, with room for a whole school signing in at the same time.
 * The answers of a running exam have a count of their own: nothing else the app does can use it up.
 */

const QUARTER = 15 * 60 * 1000;
const said = (message: string) => ({ success: false, message });

/** The account a token was made for, or ''. The signature is checked here; whether the session still stands, in `authenticate`. */
const accountOf = (req: Request) => {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) return '';
  try {
    return readSession(token).userId;
  } catch {
    return '';
  }
};
const address = (req: Request) => `a:${ipKeyGenerator(req.ip || '')}`;
const caller = (req: Request) => {
  const account = accountOf(req);
  return account ? `u:${account}` : address(req);
};
const isExamWork = (req: Request) => /^\/exams\/attempts\/[^/]+(\/(answers|events|submit)\b|$)/.test(req.path);
const common = { windowMs: QUARTER, standardHeaders: true, legacyHeaders: false };

/** Everything under /api but the exam being taken. */
export const generalLimit = rateLimit({
  ...common, keyGenerator: caller, max: (req) => (accountOf(req as Request) ? 1500 : 3000), skip: isExamWork,
  message: said('That is a lot at once. Please wait a few minutes.')
});

/** Opening, answering and submitting an exam. */
export const examLimit = rateLimit({
  ...common, keyGenerator: caller, max: 3000, skip: (req) => !isExamWork(req),
  message: said('That is a lot at once. Please wait a moment.')
});

/** Sign-in, sign-up and password reset, per address. Guessing at one account is stopped in `auth.routes.ts`. */
export const signInLimit = rateLimit({
  ...common, keyGenerator: address, max: 1500, skip: (req) => !!accountOf(req as Request),
  message: said('Too many tries. Please wait 15 minutes.')
});

/** Wrong tries from one address over all accounts: a school's typing mistakes fit, a machine's guesses do not. */
export const wrongTriesLimit = rateLimit({
  ...common, keyGenerator: address, max: 300, skipSuccessfulRequests: true,
  message: said('Too many tries. Please wait 15 minutes.')
});
