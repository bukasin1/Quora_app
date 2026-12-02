import { Router, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { Prisma, type User } from '@prisma/client';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  tokenSchema,
} from '@quorum/shared';
import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';
import { body } from '../../middleware/validate';
import { auth, requireAuth } from '../../middleware/auth';
import { badRequest, conflict, unauthorized } from '../../lib/errors';
import { SESSION_COOKIE, sessionCookieOptions, signToken } from '../../lib/auth-token';
import { toSessionUser } from '../../lib/serializers';
import {
  consumeToken,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from '../../lib/email-tokens';

export const BCRYPT_ROUNDS = 12;
// Pre-computed hash so failed logins for unknown emails take as long as real ones.
const DUMMY_HASH = bcrypt.hashSync('timing-safe-placeholder', BCRYPT_ROUNDS);

export const authRouter = Router();

function startSession(res: Response, user: Pick<User, 'id' | 'tokenVersion'>) {
  res.cookie(
    SESSION_COOKIE,
    signToken({ sub: user.id, ver: user.tokenVersion }),
    sessionCookieOptions,
  );
}

const clearSession = (res: Response) =>
  res.clearCookie(SESSION_COOKIE, { ...sessionCookieOptions, maxAge: undefined });

authRouter.post('/register', async (req, res) => {
  const input = body(req, registerSchema);
  try {
    const user = await prisma.user.create({
      data: {
        name: input.name,
        username: input.username,
        email: input.email,
        passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
      },
    });
    await sendVerificationEmail(user);
    startSession(res, user);
    res.status(201).json({ user: toSessionUser(user) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const target = JSON.stringify(err.meta?.target ?? '');
      if (target.includes('username')) {
        throw conflict('Username is taken', { username: ['That username is already taken'] });
      }
      throw conflict('Email is already registered', {
        email: ['An account with this email already exists'],
      });
    }
    throw err;
  }
});

authRouter.post('/login', async (req, res) => {
  const input = body(req, loginSchema);
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const valid = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) throw unauthorized('Invalid email or password');
  startSession(res, user);
  res.json({ user: toSessionUser(user) });
});

authRouter.post('/logout', (_req, res) => {
  clearSession(res);
  res.status(204).end();
});

authRouter.post('/logout-all', requireAuth, async (req, res) => {
  await prisma.user.update({
    where: { id: auth(req).userId },
    data: { tokenVersion: { increment: 1 } },
  });
  clearSession(res);
  res.status(204).end();
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: auth(req).userId } });
  res.json({ user: toSessionUser(user) });
});

authRouter.post('/verify-email', async (req, res) => {
  const { token } = body(req, tokenSchema);
  const userId = await consumeToken(token, 'VERIFY_EMAIL');
  const user = await prisma.user.update({
    where: { id: userId },
    data: { emailVerifiedAt: new Date() },
  });
  res.json({ user: toSessionUser(user) });
});

authRouter.post('/resend-verification', requireAuth, async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: auth(req).userId } });
  if (user.emailVerifiedAt) throw badRequest('Your email is already verified');
  await sendVerificationEmail(user);
  res.status(204).end();
});

// Always 204 so the endpoint cannot be used to discover registered emails.
authRouter.post('/forgot-password', async (req, res) => {
  const { email } = body(req, forgotPasswordSchema);
  const user = await prisma.user.findUnique({ where: { email } });
  res.status(204).end();
  // Sent after replying so response time does not reveal whether the account exists.
  if (user) {
    sendPasswordResetEmail(user).catch((err: unknown) =>
      logger.error({ err }, 'password reset email failed'),
    );
  }
});

authRouter.post('/reset-password', async (req, res) => {
  const input = body(req, resetPasswordSchema);
  const userId = await consumeToken(input.token, 'RESET_PASSWORD');
  const existing = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  // Bumping tokenVersion signs out every existing session. Using the emailed link also
  // proves the user owns the address.
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
      tokenVersion: { increment: 1 },
      emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
    },
  });
  startSession(res, user);
  res.json({ user: toSessionUser(user) });
});
