import type { Request, Response, NextFunction } from 'express';
import { ZodError, type ZodTypeAny } from 'zod';
import { AppError } from '../utils/errors.ts';

export function validateBody<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next(
          new AppError(
            400,
            'VALIDATION_ERROR',
            err.issues[0]?.message || 'Invalid request payload',
            err.issues.map((e) => ({ path: e.path.join('.'), message: e.message }))
          )
        );
        return;
      }
      next(err);
    }
  };
}
