import type { NextFunction, Request, Response } from 'express';

/**
 * Strips keys that start with "$" or contain "." from body/query/params to block NoSQL operator injection
 * (e.g. {"email": {"$gt": ""}}). Applied globally before routes.
 */
function scrub(value: unknown, depth = 0): unknown {
  if (depth > 20) return undefined;
  if (Array.isArray(value)) return value.map((v) => scrub(v, depth + 1));
  if (value && typeof value === 'object' && !(value instanceof Date) && !Buffer.isBuffer(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k.startsWith('$') || k.includes('.') || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = scrub(v, depth + 1);
    }
    return out;
  }
  return value;
}

export function sanitize(req: Request, _res: Response, next: NextFunction) {
  if (req.body) req.body = scrub(req.body);
  if (req.params) req.params = scrub(req.params) as Request['params'];
  if (req.query) {
    const clean = scrub(req.query) as Record<string, unknown>;
    for (const key of Object.keys(req.query)) delete (req.query as Record<string, unknown>)[key];
    Object.assign(req.query, clean);
  }
  next();
}
