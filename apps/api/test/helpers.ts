import { vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { readOutbox } from '../src/lib/mailer';
import { prisma } from '../src/lib/prisma';

export const app = createApp();

let counter = 0;
const unique = () => `${Date.now().toString(36)}${counter++}`;

export async function registerUser(opts: { verified?: boolean } = {}) {
  const agent = request.agent(app);
  const id = unique();
  const input = {
    name: `User ${id}`,
    username: `u_${id}`.slice(0, 20),
    email: `user${id}@example.com`,
    password: 'Password123',
  };
  const res = await agent.post('/api/auth/register').send(input).expect(201);
  if (opts.verified !== false) {
    await prisma.user.update({
      where: { id: res.body.user.id },
      data: { emailVerifiedAt: new Date() },
    });
  }
  return { agent, user: res.body.user as { id: string; username: string; email: string }, input };
}

/** Pulls the token out of the newest email sent to an address. */
export async function waitForEmail(email: string, subject: RegExp) {
  await vi.waitFor(() => {
    if (!subject.test(readOutbox(email)[0]?.subject ?? ''))
      throw new Error(`No email for ${email}`);
  });
}

export function tokenFromLatestEmail(email: string) {
  const mail = readOutbox(email)[0];
  if (!mail?.link) throw new Error(`No email for ${email}`);
  return new URL(mail.link).searchParams.get('token')!;
}

export async function askQuestion(
  agent: ReturnType<typeof request.agent>,
  overrides: Record<string, unknown> = {},
) {
  const res = await agent
    .post('/api/questions')
    .send({
      title: 'How do I write a good integration test?',
      body: 'Looking for **practical** tips.',
      categorySlug: 'technology',
      ...overrides,
    })
    .expect(201);
  return res.body as { id: string };
}
