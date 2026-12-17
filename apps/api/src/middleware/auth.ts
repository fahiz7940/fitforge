import type { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { forbidden, unauthorized } from '../utils/AppError';
import { verifyAccessToken, type AccessPayload } from '../modules/auth/tokens';

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AccessPayload & { userId: Types.ObjectId };
  }
}

function readToken(req: Request): string | null {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) return h.slice(7);
  return null;
}

/** Requires a valid access token. */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (!token) return next(unauthorized());
  try {
    const p = verifyAccessToken(token);
    req.auth = { ...p, userId: new Types.ObjectId(p.sub) };
    next();
  } catch {
    next(unauthorized('Session expired'));
  }
}

/** Attaches auth if present but never fails. */
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (token) {
    try {
      const p = verifyAccessToken(token);
      req.auth = { ...p, userId: new Types.ObjectId(p.sub) };
    } catch {
      /* ignore */
    }
  }
  next();
}

export function requireRole(role: 'admin') {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(unauthorized());
    if (req.auth.role !== role) return next(forbidden());
    next();
  };
}

/** Non-null userId accessor for handlers behind requireAuth. */
export const uid = (req: Request): Types.ObjectId => req.auth!.userId;
