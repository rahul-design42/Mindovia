import { Request, Response } from 'express';
import * as AuthService from '../services/auth.service';
import Session from '../models/Session';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

const deviceOf = (req: Request) => String(req.body.device || 'Unknown device');
const ok = (res: Response, data: unknown, message: string, status = 200) =>
  res.status(status).json(new ApiResponse(status, data, message));

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { role, displayName, username, email, password, targetExamination, targetYear, birthDate } = req.body;
  const i = role === 'institution' ? req.body.institution : undefined;
  const institution = i && {
    name: String(i.name).trim(), institutionType: i.institutionType, city: String(i.city ?? '').trim(), description: String(i.description ?? '').trim(),
    approveStudents: i.approveStudents !== false, teachersCanInvite: i.teachersCanInvite !== false
  };
  const data = await AuthService.registerUser({
    role, displayName, username, email, password, targetExamination, targetYear, institution, ...(role === 'student' ? { birthDate } : {})
  });
  ok(res, data, 'We sent you a code', 201);
});

export const verifyEmail = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await AuthService.verifyEmail(req.body.verifyToken, req.body.code, deviceOf(req)), 'Email verified');
});

export const resendCode = asyncHandler(async (req: Request, res: Response) => {
  await AuthService.resendVerifyCode(req.body.verifyToken);
  ok(res, null, 'We sent you a new code');
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await AuthService.loginUser(req.body.identifier, req.body.password, deviceOf(req)), 'Signed in');
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  await AuthService.forgotPassword(req.body.email);
  ok(res, null, 'If that email has an account, we sent it a code');
});

export const checkResetCode = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await AuthService.checkResetCode(req.body.email, req.body.code), 'Code accepted');
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  await AuthService.resetPassword(req.body.resetToken, req.body.password);
  ok(res, null, 'Password changed. Please sign in.');
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  await Session.deleteOne({ _id: req.sessionId });
  ok(res, null, 'Signed out');
});

export const logoutOthers = asyncHandler(async (req: Request, res: Response) => {
  const gone = await Session.deleteMany({ userId: req.user.id, _id: { $ne: req.sessionId } });
  ok(res, { signedOut: gone.deletedCount }, 'Signed out of your other devices');
});

export const sessions = asyncHandler(async (req: Request, res: Response) => {
  const list = await Session.find({ userId: req.user.id, expiresAt: { $gt: new Date() } }).sort({ lastUsedAt: -1 });
  ok(res, list.map((s) => ({ device: s.device, lastUsedAt: s.lastUsedAt, current: s.id === req.sessionId })), 'Your devices');
});
