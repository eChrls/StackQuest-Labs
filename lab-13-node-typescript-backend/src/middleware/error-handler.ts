import type { ErrorRequestHandler } from 'express';
import { z } from 'zod';
import { HttpError } from '../errors';

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof z.ZodError) {
    const details = error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
    return void res.status(400).json({ error: 'validation_error', details });
  }
  if (error instanceof HttpError) {
    return void res.status(error.status).json({ error: error.code, message: error.message });
  }
  // express.json() reports a malformed body with a status of its own.
  if (error?.type === 'entity.parse.failed') {
    return void res.status(400).json({ error: 'invalid_json' });
  }
  console.error(error);
  res.status(500).json({ error: 'internal_error' });
};
