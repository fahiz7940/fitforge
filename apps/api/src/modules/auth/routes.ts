import { Router } from 'express';
import { z } from 'zod';
import { forgotSchema, loginSchema, passwordSchema, registerSchema, resetSchema } from '@fitforge/shared';
import { env } from '../../config/env';
import { requireAuth, uid } from '../../middleware/auth';
import { authLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { ah } from '../../utils/async';
import { badRequest } from '../../utils/AppError';
import { User, toMe, type UserDoc } from '../users/model';
import { googleCallback, googleStart } from './google';
import * as auth from './service';

export const authRouter = Router();

authRouter.get('/config', (_req, res) => res.json({ google: env.googleEnabled, ai: env.aiEnabled }));

authRouter.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  ah(async (req, res) => {
    const { user, devVerifyUrl } = await auth.register(req.body);
    const accessToken = await auth.issueSession(user, req, res);
    res.status(201).json({ accessToken, user: toMe(user), devVerifyUrl });
  }),
);

authRouter.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  ah(async (req, res) => {
    const user = await auth.login(req.body.email, req.body.password);
    const accessToken = await auth.issueSession(user, req, res);
    res.json({ accessToken, user: toMe(user) });
  }),
);

authRouter.post(
  '/refresh',
  ah(async (req, res) => {
    const { accessToken, user } = await auth.refresh(req, res);
    res.json({ accessToken, user: toMe(user) });
  }),
);

authRouter.post(
  '/logout',
  ah(async (req, res) => {
    await auth.logout(req, res);
    res.status(204).end();
  }),
);

authRouter.post(
  '/verify-email',
  authLimiter,
  validate(z.object({ token: z.string().min(10).max(200) })),
  ah(async (req, res) => {
    await auth.verifyEmail(req.body.token);
    res.json({ ok: true });
  }),
);

authRouter.post(
  '/resend-verification',
  authLimiter,
  requireAuth,
  ah(async (req, res) => {
    const user = (await User.findById(uid(req)).lean()) as UserDoc | null;
    if (!user) throw badRequest('Account not found');
    if (user.emailVerified) return res.json({ ok: true, alreadyVerified: true });
    const devVerifyUrl = await auth.sendVerification(user);
    res.json({ ok: true, devVerifyUrl });
  }),
);

authRouter.post(
  '/forgot-password',
  authLimiter,
  validate(forgotSchema),
  ah(async (req, res) => {
    const devResetUrl = await auth.forgotPassword(req.body.email);
    // Always 200 so attackers can't probe which emails exist.
    res.json({ ok: true, ...(devResetUrl ? { devResetUrl } : {}) });
  }),
);

authRouter.post(
  '/reset-password',
  authLimiter,
  validate(resetSchema),
  ah(async (req, res) => {
    await auth.resetPassword(req.body.token, req.body.password);
    res.json({ ok: true });
  }),
);

authRouter.post(
  '/change-password',
  authLimiter,
  requireAuth,
  validate(z.object({ current: z.string().max(128).default(''), password: passwordSchema })),
  ah(async (req, res) => {
    await auth.changePassword(uid(req), req.body.current, req.body.password);
    res.json({ ok: true });
  }),
);

authRouter.get('/google', googleStart);
authRouter.get('/google/callback', ah(googleCallback));
