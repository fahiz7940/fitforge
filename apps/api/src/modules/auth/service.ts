import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { hash as argonHash, verify as argonVerify } from '@node-rs/argon2';
import type { RegisterInput } from '@fitforge/shared';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { emailLayout, sendMail } from '../../services/mailer';
import { badRequest, conflict, tooMany, unauthorized } from '../../utils/AppError';
import { User, type UserDoc } from '../users/model';
import { Session, VerificationToken } from './model';
import { REFRESH_COOKIE, REFRESH_TTL_MS, hashToken, randomToken, signAccessToken } from './tokens';

const ARGON_OPTS = { memoryCost: 19456, timeCost: 2, parallelism: 1 };
const MAX_FAILED = 6;
const LOCK_MS = 15 * 60 * 1000;

export const hashPassword = (pw: string) => argonHash(pw, ARGON_OPTS);
export const verifyPassword = (hash: string, pw: string) => argonVerify(hash, pw).catch(() => false);

function cookieOpts() {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: (env.isProd ? 'none' : 'lax') as 'none' | 'lax',
    path: '/api/v1/auth',
    maxAge: REFRESH_TTL_MS,
  };
}

export function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE, { ...cookieOpts(), maxAge: undefined });
}

/** Creates a refresh session, sets the cookie and returns a fresh access token. */
export async function issueSession(user: UserDoc, req: Request, res: Response, family?: string): Promise<string> {
  const token = randomToken();
  await Session.create({
    userId: user._id,
    tokenHash: hashToken(token),
    family: family ?? crypto.randomUUID(),
    userAgent: String(req.headers['user-agent'] ?? '').slice(0, 200),
    ip: req.ip ?? '',
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });
  res.cookie(REFRESH_COOKIE, token, cookieOpts());
  return signAccessToken({ sub: String(user._id), role: user.role as 'user' | 'admin', tv: user.tokenVersion ?? 0 });
}

async function promoteIfAdmin(user: UserDoc) {
  if (env.adminEmails.includes(user.email) && user.role !== 'admin') {
    await User.updateOne({ _id: user._id }, { role: 'admin' });
    user.role = 'admin';
  }
}

export async function uniqueUsername(base: string): Promise<string> {
  const clean = base.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 18) || 'athlete';
  let candidate = clean.length >= 3 ? clean : `${clean}fit`;
  for (let i = 0; i < 20; i++) {
    if (!(await User.exists({ usernameLower: candidate }))) return candidate;
    candidate = `${clean.slice(0, 16)}${Math.floor(Math.random() * 9000 + 1000)}`;
  }
  return `athlete${Date.now().toString(36)}`;
}

export async function register(input: RegisterInput): Promise<{ user: UserDoc; devVerifyUrl?: string }> {
  const email = input.email.toLowerCase();
  if (await User.exists({ email })) throw conflict('An account with this email already exists');
  if (await User.exists({ usernameLower: input.username.toLowerCase() })) throw conflict('That username is taken');
  const user = (await User.create({
    email,
    name: input.name,
    username: input.username,
    usernameLower: input.username.toLowerCase(),
    passwordHash: await hashPassword(input.password),
  })) as unknown as UserDoc;
  await promoteIfAdmin(user);
  const devVerifyUrl = await sendVerification(user);
  return { user, devVerifyUrl };
}

export async function login(emailRaw: string, password: string): Promise<UserDoc> {
  const email = emailRaw.toLowerCase();
  const user = await User.findOne({ email }).select('+passwordHash +failedLogins +lockUntil');
  // Same message whether the email exists or not (no account enumeration).
  const invalid = unauthorized('Incorrect email or password');
  if (!user) {
    await hashPassword(password); // equalise timing
    throw invalid;
  }
  if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
    throw tooMany('Too many failed attempts. Try again in a few minutes or reset your password.');
  }
  if (!user.passwordHash) throw unauthorized('This account uses Google sign-in. Continue with Google instead.');
  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok) {
    const failed = (user.failedLogins ?? 0) + 1;
    await User.updateOne(
      { _id: user._id },
      failed >= MAX_FAILED ? { failedLogins: 0, lockUntil: new Date(Date.now() + LOCK_MS) } : { failedLogins: failed },
    );
    throw invalid;
  }
  await User.updateOne({ _id: user._id }, { failedLogins: 0, $unset: { lockUntil: 1 }, lastSeenAt: new Date() });
  const doc = user.toObject() as unknown as UserDoc;
  await promoteIfAdmin(doc);
  return doc;
}

/** Rotates the refresh token. Reusing an already-rotated token revokes every session in its family. */
export async function refresh(req: Request, res: Response): Promise<{ accessToken: string; user: UserDoc }> {
  const raw = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  if (!raw) throw unauthorized('No session');
  const session = await Session.findOne({ tokenHash: hashToken(raw) });
  if (!session) {
    clearRefreshCookie(res);
    throw unauthorized('Session not found');
  }
  if (session.revokedAt) {
    // A rotated token presented again within a few seconds is almost always a parallel tab refresh, not theft.
    const graceMs = 10_000;
    if (Date.now() - session.revokedAt.getTime() > graceMs) {
      await Session.updateMany({ family: session.family, revokedAt: null }, { revokedAt: new Date() });
      logger.warn({ userId: session.userId }, 'Refresh token reuse detected; family revoked');
    }
    clearRefreshCookie(res);
    throw unauthorized('Session expired, please sign in again');
  }
  if (session.expiresAt.getTime() < Date.now()) {
    clearRefreshCookie(res);
    throw unauthorized('Session expired, please sign in again');
  }
  const user = (await User.findById(session.userId).lean()) as UserDoc | null;
  if (!user) {
    clearRefreshCookie(res);
    throw unauthorized('Account not found');
  }
  session.revokedAt = new Date();
  await session.save();
  await User.updateOne({ _id: user._id }, { lastSeenAt: new Date() });
  const accessToken = await issueSession(user, req, res, session.family);
  return { accessToken, user };
}

export async function logout(req: Request, res: Response): Promise<void> {
  const raw = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  if (raw) await Session.updateOne({ tokenHash: hashToken(raw) }, { revokedAt: new Date() });
  clearRefreshCookie(res);
}

async function createToken(userId: unknown, type: 'verify' | 'reset', ttlMs: number): Promise<string> {
  await VerificationToken.deleteMany({ userId, type });
  const token = randomToken(32);
  await VerificationToken.create({ userId, type, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + ttlMs) });
  return token;
}

/** Sends the verification email. Returns the link in non-production so the UI can surface it for testing. */
export async function sendVerification(user: Pick<UserDoc, '_id' | 'email' | 'name'>): Promise<string | undefined> {
  const token = await createToken(user._id, 'verify', 48 * 3600_000);
  const url = `${env.webOrigins[0]}/verify-email?token=${token}`;
  await sendMail(
    user.email,
    'Verify your FitForge email',
    `Hi ${user.name},\n\nConfirm your email to unlock posting and challenges:\n${url}\n\nThis link expires in 48 hours.`,
    emailLayout('Confirm your email', `Hi ${user.name}, tap below to verify your email and unlock posting and challenges.`, { label: 'Verify email', url }),
  );
  return env.isProd ? undefined : url;
}

export async function verifyEmail(token: string): Promise<void> {
  const doc = await VerificationToken.findOneAndDelete({ tokenHash: hashToken(token), type: 'verify' });
  if (!doc || doc.expiresAt.getTime() < Date.now()) throw badRequest('This verification link is invalid or has expired');
  await User.updateOne({ _id: doc.userId }, { emailVerified: true });
}

export async function forgotPassword(email: string): Promise<string | undefined> {
  const user = await User.findOne({ email: email.toLowerCase() }).lean();
  if (!user) return undefined; // silent: no enumeration
  const token = await createToken(user._id, 'reset', 60 * 60_000);
  const url = `${env.webOrigins[0]}/reset-password?token=${token}`;
  await sendMail(
    user.email,
    'Reset your FitForge password',
    `Hi ${user.name},\n\nReset your password here (valid for 1 hour):\n${url}\n\nIf you didn't ask for this, ignore this email.`,
    emailLayout('Reset your password', 'Tap below to choose a new password. The link is valid for 1 hour. If you didn’t request this, you can ignore this email.', { label: 'Reset password', url }),
  );
  return env.isProd ? undefined : url;
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const doc = await VerificationToken.findOneAndDelete({ tokenHash: hashToken(token), type: 'reset' });
  if (!doc || doc.expiresAt.getTime() < Date.now()) throw badRequest('This reset link is invalid or has expired');
  await User.updateOne(
    { _id: doc.userId },
    { passwordHash: await hashPassword(password), $inc: { tokenVersion: 1 }, emailVerified: true, failedLogins: 0, $unset: { lockUntil: 1 } },
  );
  await Session.updateMany({ userId: doc.userId, revokedAt: null }, { revokedAt: new Date() });
}

export async function changePassword(userId: unknown, current: string, next: string): Promise<void> {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw unauthorized();
  if (user.passwordHash && !(await verifyPassword(user.passwordHash, current))) throw badRequest('Current password is incorrect');
  user.passwordHash = await hashPassword(next);
  await user.save();
}
