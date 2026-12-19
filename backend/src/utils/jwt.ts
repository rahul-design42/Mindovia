import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';

/** Sign-in token. Valid only while its Session document exists. */
export const signSession = (userId: string, sessionId: string) =>
  jwt.sign({ userId, sid: sessionId }, config.JWT_SECRET, { expiresIn: '30d' });

export const readSession = (token: string): { userId: string; sid: string } => {
  const p = jwt.verify(token, config.JWT_SECRET, { algorithms: ['HS256'] }) as any;
  if (typeof p.userId !== 'string' || typeof p.sid !== 'string') throw new Error('Not a session token');
  return { userId: p.userId, sid: p.sid };
};

type StepPurpose = 'verify' | 'reset';

/** Changes whenever the password changes, which makes older step tokens useless. */
const fingerprint = (passwordHash: string) => crypto.createHash('sha256').update(passwordHash).digest('hex').slice(0, 24);

/** Short token carried between the steps of sign-up and password reset. It cannot sign anyone in. */
export const signStep = (purpose: StepPurpose, userId: string, passwordHash: string, expiresIn: '1h' | '10m') =>
  jwt.sign({ uid: userId, step: purpose, fp: fingerprint(passwordHash) }, config.JWT_SECRET, { expiresIn });

export const readStep = (purpose: StepPurpose, token: string): { uid: string; matches: (passwordHash?: string) => boolean } | null => {
  try {
    const p = jwt.verify(token, config.JWT_SECRET, { algorithms: ['HS256'] }) as any;
    if (p.step !== purpose || typeof p.uid !== 'string') return null;
    return { uid: p.uid, matches: (h) => !!h && fingerprint(h) === p.fp };
  } catch {
    return null;
  }
};
