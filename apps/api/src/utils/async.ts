import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { Types } from 'mongoose';
import { badRequest } from './AppError';

/** Wraps async handlers so rejected promises reach the error middleware (Express 4). */
export const ah =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };

/** Parses a route param as an ObjectId or throws 400. */
export function oid(value: unknown, name = 'id'): Types.ObjectId {
  if (typeof value !== 'string' || !Types.ObjectId.isValid(value)) throw badRequest(`Invalid ${name}`);
  return new Types.ObjectId(value);
}
