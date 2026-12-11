import type { DecodedIdToken } from 'firebase-admin/auth';
import type { NextFunction, Request, Response } from 'express';
import { adminAuth } from '../lib/firebaseAdmin';
import { HttpError } from '../lib/httpError';

// The scheme is case-insensitive (RFC 7235); the token must not be empty.
const BEARER = /^Bearer\s+(\S+)\s*$/i;

function toUsername({ name, email }: DecodedIdToken): string {
  const displayName: unknown = name;
  if (typeof displayName === 'string' && displayName) return displayName;
  return email?.split('@')[0] || 'Anonymous';
}

/** Requires `Authorization: Bearer <Firebase ID token>` and sets `req.user`. */
export async function verifyFirebaseToken(req: Request, _res: Response, next: NextFunction) {
  const token = BEARER.exec(req.get('Authorization') ?? '')?.[1];
  if (!token) throw new HttpError(401, 'Missing token');

  let decoded: DecodedIdToken;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (error) {
    // Log the reason (for example auth/id-token-expired), never the token.
    const reason = error instanceof Error && 'code' in error ? error.code : 'unknown reason';
    console.error(`Token rejected: ${String(reason)}`);
    throw new HttpError(401, 'Unauthorized');
  }

  req.user = { uid: decoded.uid, username: toUsername(decoded) };
  next();
}
