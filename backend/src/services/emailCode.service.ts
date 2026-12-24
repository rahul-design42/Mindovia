import crypto from 'crypto';
import EmailCode, { CodePurpose } from '../models/EmailCode';
import ApiError from '../utils/ApiError';
import { config } from '../config/env';
import { renderEmail, sendMail } from '../utils/mailer';

export const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const RESEND_SECONDS = 60;
const MAX_PER_HOUR = 5;

const SUBJECT: Record<CodePurpose, string> = {
  verify: 'is your Mindoviaa code',
  reset: 'is your Mindoviaa password reset code'
};

const hash = (userId: string, purpose: CodePurpose, code: string) =>
  crypto.createHmac('sha256', config.JWT_SECRET).update(`${userId}:${purpose}:${code}`).digest('hex');

export const sendCode = async (userId: string, purpose: CodePurpose, email: string) => {
  const now = Date.now();
  const existing = await EmailCode.findOne({ userId, purpose });
  if (existing) {
    const wait = Math.ceil((existing.sentAt.getTime() + RESEND_SECONDS * 1000 - now) / 1000);
    if (wait > 0) throw new ApiError(429, `Please wait ${wait} seconds before asking for a new code.`);
  }
  const sameWindow = !!existing && now - existing.windowStart.getTime() < 3600_000;
  if (sameWindow && existing!.sentInWindow >= MAX_PER_HOUR) {
    throw new ApiError(429, 'Too many codes sent. Please try again in an hour.');
  }

  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  await EmailCode.findOneAndUpdate(
    { userId, purpose },
    {
      email,
      codeHash: hash(userId, purpose, code),
      attempts: 0,
      sentAt: new Date(now),
      windowStart: sameWindow ? existing!.windowStart : new Date(now),
      sentInWindow: sameWindow ? existing!.sentInWindow + 1 : 1,
      expiresAt: new Date(now + CODE_MINUTES * 60_000),
      deleteAt: new Date(now + 2 * 3600_000)
    },
    { upsert: true }
  );
  try {
    const isReset = purpose === 'reset';
    await sendMail(
      email,
      `${code} ${SUBJECT[purpose]}`,
      `Your Mindoviaa code is ${code}\n\nIt works for ${CODE_MINUTES} minutes. If you did not ask for it, you can ignore this email. Never share this code with anyone.`,
      renderEmail({
        eyebrow: isReset ? 'Password Reset' : 'Verify Email',
        eyebrowBg: isReset ? '#FF9B85' : '#A6D1FF',
        heading: isReset ? 'Reset your password' : 'Confirm your email',
        intro: isReset
          ? `Use the 6-digit code below to reset your Mindoviaa password. It stays valid for ${CODE_MINUTES} minutes.`
          : `Welcome to Mindoviaa! Enter the 6-digit code below to verify your email address. It stays valid for ${CODE_MINUTES} minutes.`,
        code,
        codeBg: isReset ? '#FFF1EE' : '#FFF8D6',
        note: 'Never share this code with anyone. If you did not request it, you can safely ignore this email.'
      })
    );
  } catch (error) {
    // The person never got this code, so let them try again straight away.
    await EmailCode.updateOne({ userId, purpose }, { sentAt: new Date(0), expiresAt: new Date(0) });
    throw error;
  }
};

/** Checks a code and uses it up. Returns the email address it was sent to. */
export const useCode = async (userId: string, purpose: CodePurpose, code: string) => {
  const wrong = new ApiError(400, 'That code is wrong or has expired.');
  // Counting the attempt in the same step as the read stops parallel guesses getting past the limit.
  const doc = await EmailCode.findOneAndUpdate(
    { userId, purpose, expiresAt: { $gt: new Date() }, attempts: { $lt: MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { new: true }
  );
  if (!doc) throw wrong;
  const given = Buffer.from(hash(userId, purpose, code));
  if (!crypto.timingSafeEqual(given, Buffer.from(doc.codeHash))) throw wrong;
  const used = await EmailCode.deleteOne({ _id: doc._id, codeHash: doc.codeHash });
  if (!used.deletedCount) throw wrong;
  return doc.email;
};
