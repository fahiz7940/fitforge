import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { MulterError } from 'multer';
import { AppError } from '../utils/AppError';
import { logger } from '../config/logger';
import { env } from '../config/env';

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
}

/** Centralised error renderer: { error: { code, message, fields? } }. Never leaks stack traces in production. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    const flat = err.flatten();
    return res.status(400).json({
      error: { code: 'VALIDATION', message: firstMessage(flat) ?? 'Invalid input', fields: flat.fieldErrors, formErrors: flat.formErrors },
    });
  }
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err instanceof MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : 'Upload failed';
    return res.status(400).json({ error: { code: 'UPLOAD', message: msg } });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: { code: 'BAD_REQUEST', message: `Invalid ${err.path}` } });
  }
  if (typeof err === 'object' && err && (err as { code?: number }).code === 11000) {
    const key = Object.keys((err as { keyValue?: object }).keyValue ?? {})[0] ?? 'value';
    return res.status(409).json({ error: { code: 'CONFLICT', message: `That ${key.replace('Lower', '')} is already taken` } });
  }
  if (typeof err === 'object' && err && (err as { type?: string }).type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'TOO_LARGE', message: 'Request is too large' } });
  }
  logger.error({ err, path: req.path }, 'Unhandled error');
  res.status(500).json({
    error: { code: 'INTERNAL', message: 'Something went wrong on our side', ...(env.isProd ? {} : { debug: String(err) }) },
  });
}

function firstMessage(flat: { formErrors: string[]; fieldErrors: Record<string, string[] | undefined> }) {
  if (flat.formErrors[0]) return flat.formErrors[0];
  for (const [k, v] of Object.entries(flat.fieldErrors)) if (v?.[0]) return `${k}: ${v[0]}`;
  return null;
}
