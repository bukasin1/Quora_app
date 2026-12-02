import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { SESSION_COOKIE, verifyToken } from '../lib/auth-token';
import { HttpError, unauthorized } from '../lib/errors';

export interface AuthContext {
  userId: string;
  emailVerified: boolean;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

async function resolveAuth(token: string | undefined): Promise<AuthContext | null> {
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, tokenVersion: true, emailVerifiedAt: true },
  });
  if (!user || user.tokenVersion !== payload.ver) return null;
  return { userId: user.id, emailVerified: Boolean(user.emailVerifiedAt) };
}

/** Attaches req.auth when a valid session cookie is present; never rejects. */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  req.auth = (await resolveAuth(req.cookies?.[SESSION_COOKIE])) ?? undefined;
  next();
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const ctx = req.auth ?? (await resolveAuth(req.cookies?.[SESSION_COOKIE]));
  if (!ctx) throw unauthorized();
  req.auth = ctx;
  next();
}

export function requireVerifiedEmail(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth?.emailVerified) {
    throw new HttpError(403, 'EMAIL_NOT_VERIFIED', 'Verify your email address to post');
  }
  next();
}

/** Narrows req.auth for handlers mounted behind requireAuth. */
export function auth(req: Request): AuthContext {
  if (!req.auth) throw unauthorized();
  return req.auth;
}
