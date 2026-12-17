import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';

export interface AccessPayload {
  sub: string;
  role: 'user' | 'admin';
  tv: number;
}

export const ACCESS_TTL_SEC = 15 * 60;
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const REFRESH_COOKIE = 'ff_rt';

export function signAccessToken(p: AccessPayload): string {
  return jwt.sign(p, env.JWT_ACCESS_SECRET, { expiresIn: ACCESS_TTL_SEC, issuer: 'fitforge' });
}

export function verifyAccessToken(token: string): AccessPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: 'fitforge' }) as AccessPayload;
}

/** Opaque random token; only its SHA-256 hash (keyed with the refresh secret) is stored. */
export function randomToken(bytes = 48): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function hashToken(token: string): string {
  return crypto.createHmac('sha256', env.JWT_REFRESH_SECRET).update(token).digest('hex');
}
