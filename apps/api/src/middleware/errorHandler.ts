import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '../lib/httpError';

/** Maps any error to a status and a message that is safe to send. */
function toResponse(error: unknown): { status: number; message: string } {
  if (error instanceof ZodError) {
    return { status: 400, message: error.issues[0]?.message ?? 'Invalid request' };
  }
  if (error instanceof HttpError) return { status: error.status, message: error.message };

  // express.json() failures carry a `type`; without this they would surface as 500.
  if (error instanceof Error && 'type' in error) {
    if (error.type === 'entity.parse.failed') return { status: 400, message: 'Malformed JSON body' };
    if (error.type === 'entity.too.large') return { status: 413, message: 'Request body too large' };
  }
  return { status: 500, message: 'Internal Server Error' };
}

// Express recognizes an error middleware by its four parameters.
export function errorHandler(error: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) {
    next(error);
    return;
  }
  const { status, message } = toResponse(error);
  if (status === 500) console.error('Unhandled error:', error instanceof Error ? error.name : 'unknown');
  res.status(status).json({ error: message });
}
