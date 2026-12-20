import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import User, { IUser } from '../models/User';
import Session from '../models/Session';
import ApiError from '../utils/ApiError';
import { readSession, readStep, signSession, signStep } from '../utils/jwt';
import EmailCode from '../models/EmailCode';
import { sendCode, useCode } from './emailCode.service';
import { InstitutionService } from './institution.service';
import { LEGAL_VERSION } from '../config/legal';
import { passwordProblem } from '../utils/password';
import { readBirthDate } from '../utils/age';

const SESSION_DAYS = 30;
const ROLES: Record<string, IUser['globalRole']> = {
  student: 'Student',
  teacher: 'Teacher',
  institution: 'Institution Admin'
};
// Compared against when no account matches, so the reply takes the same time either way.
const DUMMY_HASH = bcrypt.hashSync('no-account-has-this-password', 10);

export const hashPassword = (password: string) => bcrypt.hash(password, 10);
export const checkPassword = (password: string, hash?: string) => bcrypt.compare(password, hash || DUMMY_HASH);

const publicUser = async (id: unknown) => User.findById(id).select('-password');

export const startSession = async (userId: string, device: string) => {
  const held = await User.findById(userId).select('suspendedAt suspendReason');
  if (held?.suspendedAt) throw new ApiError(403, `This account is suspended.${held.suspendReason ? ` Reason: ${held.suspendReason}` : ''}`);
  const session = await Session.create({
    userId,
    device: device.slice(0, 80) || 'Unknown device',
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86400_000)
  });
  await User.updateOne({ _id: userId }, { lastSeen: new Date() });
  return { user: await publicUser(userId), token: signSession(userId, session.id) };
};

/** Finds the signed-in user for a token, or null. Used by the API and by sockets. */
export const userFromToken = async (token: string) => {
  let claims;
  try {
    claims = readSession(token);
  } catch {
    return null;
  }
  if (!mongoose.isValidObjectId(claims.sid)) return null;
  const session = await Session.findOne({ _id: claims.sid, userId: claims.userId, expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const user = await publicUser(claims.userId);
  if (!user || user.deletionStatus === 'Deleted' || user.suspendedAt) return null;
  if (Date.now() - session.lastUsedAt.getTime() > 3600_000) {
    await Session.updateOne({ _id: session._id }, { lastUsedAt: new Date() });
    await User.updateOne({ _id: user._id }, { lastSeen: new Date() });
  }
  return { user, sessionId: session.id as string };
};

/** How long a sign-up may wait for its email code before it is deleted. */
const VERIFY_MS = 3600_000;
const verifyBy = () => new Date(Date.now() + VERIFY_MS);

/**
 * A sign-up whose email was never verified owns nothing. This removes any that hold the
 * given username or email, so the name or address is free for whoever asks next.
 */
export const dropUnfinished = async (by: { username: string } | { email: string }) => {
  const users = await User.find({ ...by, emailVerified: false, deletionStatus: 'Active' }).select('_id');
  const ids = users.map((u) => u._id);
  if (!ids.length) return;
  await User.deleteMany({ _id: { $in: ids }, emailVerified: false });
  await EmailCode.deleteMany({ userId: { $in: ids } });
};

export const registerUser = async (data: {
  role: string; displayName: string; username: string; email: string; password: string;
  targetExamination?: string; targetYear?: number; institution?: Record<string, any>;
  birthDate?: string;
}) => {
  const { email, username } = data;
  const [byEmail, byUsername] = await Promise.all([User.findOne({ email }), User.findOne({ username })]);
  if (byEmail?.emailVerified) throw new ApiError(409, 'An account with this email already exists. Try signing in.');
  if (byUsername && byUsername.id !== byEmail?.id) {
    // Only a verified account holds a username. An unfinished sign-up gives it up.
    if (byUsername.emailVerified || byUsername.deletionStatus !== 'Active') throw new ApiError(409, 'That username is taken.');
    await dropUnfinished({ username });
  }

  const birthDate = readBirthDate(data.birthDate) ?? undefined;
  const fields = {
    displayName: data.displayName,
    username,
    email,
    password: await hashPassword(data.password),
    globalRole: ROLES[data.role],
    targetExamination: data.targetExamination,
    targetYear: data.targetYear,
    birthDate: birthDate ?? null,
    agreed: { version: LEGAL_VERSION, at: new Date() },
    pendingInstitution: data.institution ?? null,
    verifyBy: verifyBy()
  };
  // Nobody has proved they own this address yet, so a new sign-up replaces the unfinished one.
  // The condition matters: if the address was verified a moment ago, this must not overwrite it.
  const user = byEmail
    ? await User.findOneAndUpdate({ _id: byEmail._id, emailVerified: false }, fields, { new: true, runValidators: true })
    : await User.create(fields);
  if (!user) throw new ApiError(409, 'An account with this email already exists. Try signing in.');

  const verifyToken = signStep('verify', user.id, fields.password, '1h');
  await sendCode(user.id, 'verify', email);
  return { verifyToken, email };
};

const unverifiedUser = async (verifyToken: string) => {
  const step = readStep('verify', verifyToken);
  const user = step && (await User.findById(step.uid).select('+pendingInstitution'));
  if (!user || !step!.matches(user.password)) throw new ApiError(400, 'This sign-up has expired. Please start again.');
  if (user.emailVerified) throw new ApiError(400, 'This email is already verified. Please sign in.');
  return user;
};

export const resendVerifyCode = async (verifyToken: string) => {
  const user = await unverifiedUser(verifyToken);
  await sendCode(user.id, 'verify', user.email);
};

export const verifyEmail = async (verifyToken: string, code: string, device: string) => {
  const user = await unverifiedUser(verifyToken);
  await useCode(user.id, 'verify', code);
  const done = await User.findOneAndUpdate(
    { _id: user._id, password: user.password, emailVerified: false },
    { emailVerified: true, $unset: { verifyBy: 1, pendingInstitution: 1 } }
  );
  if (!done) throw new ApiError(400, 'This sign-up has expired. Please start again.');
  // The institution asked for at sign-up is sent for approval now that the address is proven.
  if (user.pendingInstitution) {
    await InstitutionService.open(user.id, user.pendingInstitution).catch((e) => console.error('Could not open the institution from sign-up', e));
  }
  return startSession(user.id, device);
};

export const loginUser = async (identifier: string, password: string, device: string) => {
  const id = identifier.trim().toLowerCase();
  const user = await User.findOne(id.includes('@') ? { email: id } : { username: id });
  const ok = await checkPassword(password, user?.password);
  if (!user || !ok || user.deletionStatus === 'Deleted') throw new ApiError(401, 'Wrong email, username or password.');

  if (!user.emailVerified) {
    // The password was right, so finish the sign-up instead of refusing.
    await User.updateOne({ _id: user._id, emailVerified: false }, { verifyBy: verifyBy() });
    try {
      await sendCode(user.id, 'verify', user.email);
    } catch (error) {
      if (!(error instanceof ApiError) || error.statusCode !== 429) throw error; // a recent code still works
    }
    return { needsVerification: true, email: user.email, verifyToken: signStep('verify', user.id, user.password!, '1h') };
  }
  return startSession(user.id, device);
};

/** Never says whether the address has an account. */
export const forgotPassword = async (email: string) => {
  const user = await User.findOne({ email, emailVerified: true, deletionStatus: { $ne: 'Deleted' } });
  if (!user) return;
  // Not awaited, and errors only logged: a slower or different reply would give the account away.
  sendCode(user.id, 'reset', email).catch((e) => {
    if (e?.statusCode !== 429) console.error('Reset code not sent:', e?.message);
  });
};

export const checkResetCode = async (email: string, code: string) => {
  const user = await User.findOne({ email, emailVerified: true });
  if (!user?.password) throw new ApiError(400, 'That code is wrong or has expired.');
  await useCode(user.id, 'reset', code);
  return { resetToken: signStep('reset', user.id, user.password, '10m') };
};

const mustBeStrong = (password: string, user: IUser) => {
  const problem = passwordProblem(password, user);
  if (problem) throw new ApiError(400, problem);
};

export const resetPassword = async (resetToken: string, password: string) => {
  const step = readStep('reset', resetToken);
  const user = step && (await User.findById(step.uid));
  if (!user || !step!.matches(user.password)) throw new ApiError(400, 'This reset has expired. Please ask for a new code.');
  mustBeStrong(password, user);
  const done = await User.findOneAndUpdate(
    { _id: user._id, password: user.password },
    { password: await hashPassword(password), passwordChangedAt: new Date() }
  );
  if (!done) throw new ApiError(400, 'This reset has expired. Please ask for a new code.');
  await Session.deleteMany({ userId: user._id });
};

export const changePassword = async (userId: string, sessionId: string, oldPassword: string, newPassword: string) => {
  const user = await User.findById(userId);
  if (!user || !(await checkPassword(oldPassword, user.password))) throw new ApiError(400, 'Your current password is wrong.');
  mustBeStrong(newPassword, user);
  user.password = await hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  await user.save();
  await Session.deleteMany({ userId, _id: { $ne: sessionId } });
};
