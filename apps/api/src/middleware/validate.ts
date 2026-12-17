import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';

/** Validates and replaces req[part] with the parsed (coerced, stripped) value. ZodErrors go to the error middleware. */
export const validate =
  (schema: ZodTypeAny, part: 'body' | 'query' | 'params' = 'body') =>
  (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[part]);
    if (!result.success) return next(result.error);
    (req as unknown as Record<string, unknown>)[part] = result.data;
    next();
  };
