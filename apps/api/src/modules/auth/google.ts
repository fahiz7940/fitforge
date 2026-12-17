import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { User, type UserDoc } from '../users/model';
import { issueSession, uniqueUsername } from './service';

const STATE_COOKIE = 'ff_os';
const redirectUri = () => `${env.API_PUBLIC_URL}/api/v1/auth/google/callback`;

/** Step 1: redirect to Google's consent screen with a CSRF state cookie. */
export function googleStart(_req: Request, res: Response) {
  if (!env.googleEnabled) return res.redirect(`${env.webOrigins[0]}/login?error=google_disabled`);
  const state = crypto.randomBytes(16).toString('hex');
  res.cookie(STATE_COOKIE, state, { httpOnly: true, secure: env.isProd, sameSite: 'lax', maxAge: 10 * 60_000, path: '/api/v1/auth' });
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
}

/** Step 2: exchange the code, upsert the user, set the refresh cookie and bounce back to the web app. */
export async function googleCallback(req: Request, res: Response) {
  const fail = (reason: string) => res.redirect(`${env.webOrigins[0]}/login?error=${reason}`);
  try {
    const { code, state } = req.query as Record<string, string | undefined>;
    if (!code || !state || state !== req.cookies?.[STATE_COOKIE]) return fail('google_state');
    res.clearCookie(STATE_COOKIE, { path: '/api/v1/auth' });

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri(),
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) return fail('google_token');
    const { access_token } = (await tokenRes.json()) as { access_token: string };
    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${access_token}` } });
    if (!infoRes.ok) return fail('google_profile');
    const info = (await infoRes.json()) as { sub: string; email: string; email_verified: boolean; name?: string; picture?: string };
    if (!info.email || !info.email_verified) return fail('google_unverified');

    let user = (await User.findOne({ googleId: info.sub }).lean()) as UserDoc | null;
    if (!user) {
      const byEmail = await User.findOne({ email: info.email.toLowerCase() });
      if (byEmail) {
        byEmail.googleId = info.sub;
        byEmail.emailVerified = true;
        if (!byEmail.avatarUrl && info.picture) byEmail.avatarUrl = info.picture;
        await byEmail.save();
        user = byEmail.toObject() as unknown as UserDoc;
      } else {
        const username = await uniqueUsername(info.email.split('@')[0]);
        const created = await User.create({
          email: info.email.toLowerCase(),
          googleId: info.sub,
          emailVerified: true,
          name: (info.name ?? username).slice(0, 50),
          username,
          usernameLower: username,
          avatarUrl: info.picture ?? '',
          role: env.adminEmails.includes(info.email.toLowerCase()) ? 'admin' : 'user',
        });
        user = created.toObject() as unknown as UserDoc;
      }
    }
    await issueSession(user, req, res);
    res.redirect(`${env.webOrigins[0]}/auth/callback`);
  } catch (err) {
    logger.error({ err }, 'Google OAuth failed');
    fail('google');
  }
}
