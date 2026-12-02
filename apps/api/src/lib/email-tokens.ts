import crypto from 'node:crypto';
import type { TokenPurpose } from '@prisma/client';
import { prisma } from './prisma';
import { config } from '../config';
import { sendMail } from './mailer';
import { badRequest } from './errors';

const TTL_MS: Record<TokenPurpose, number> = {
  VERIFY_EMAIL: 48 * 3600_000,
  RESET_PASSWORD: 3600_000,
};

const hash = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

/** Creates a single-use token (only its hash is stored) and invalidates older ones. */
export async function issueToken(userId: string, purpose: TokenPurpose) {
  const token = crypto.randomBytes(32).toString('base64url');
  await prisma.$transaction([
    prisma.emailToken.deleteMany({ where: { userId, purpose, usedAt: null } }),
    prisma.emailToken.create({
      data: {
        userId,
        purpose,
        tokenHash: hash(token),
        expiresAt: new Date(Date.now() + TTL_MS[purpose]),
      },
    }),
  ]);
  return token;
}

/** Marks the token used and returns its user id, or throws if invalid/expired/used. */
export async function consumeToken(token: string, purpose: TokenPurpose) {
  const record = await prisma.emailToken.findUnique({ where: { tokenHash: hash(token) } });
  if (!record || record.purpose !== purpose || record.usedAt || record.expiresAt < new Date()) {
    throw badRequest('This link is invalid or has expired');
  }
  const { count } = await prisma.emailToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (count === 0) throw badRequest('This link is invalid or has expired');
  return record.userId;
}

export async function sendVerificationEmail(user: { id: string; email: string; name: string }) {
  const token = await issueToken(user.id, 'VERIFY_EMAIL');
  const link = `${config.APP_URL}/verify-email?token=${token}`;
  await sendMail({
    to: user.email,
    subject: 'Confirm your Quorum email',
    text: `Hi ${user.name},\n\nConfirm your email address to start asking and answering:\n${link}\n\nThe link expires in 48 hours.`,
    link,
  });
}

export async function sendPasswordResetEmail(user: { id: string; email: string; name: string }) {
  const token = await issueToken(user.id, 'RESET_PASSWORD');
  const link = `${config.APP_URL}/reset-password?token=${token}`;
  await sendMail({
    to: user.email,
    subject: 'Reset your Quorum password',
    text: `Hi ${user.name},\n\nReset your password with this link:\n${link}\n\nIt expires in 1 hour. If you didn't ask for this, ignore this email.`,
    link,
  });
}
