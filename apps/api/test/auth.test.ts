import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, registerUser, tokenFromLatestEmail, waitForEmail } from './helpers';

describe('auth', () => {
  it('registers, starts a session and never exposes the password hash', async () => {
    const { agent, user } = await registerUser({ verified: false });
    expect(user).not.toHaveProperty('passwordHash');
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user).toMatchObject({ id: user.id, emailVerified: false });
  });

  it('rejects duplicate usernames and emails with field errors', async () => {
    const { input } = await registerUser();
    const dupeEmail = await request(app)
      .post('/api/auth/register')
      .send({ ...input, username: 'someone_else' })
      .expect(409);
    expect(dupeEmail.body.error.details.email).toBeDefined();
    const dupeUsername = await request(app)
      .post('/api/auth/register')
      .send({ ...input, email: 'other@example.com' })
      .expect(409);
    expect(dupeUsername.body.error.details.username).toBeDefined();
  });

  it('validates input with the shared schema', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', username: 'Bad Name!', email: 'nope', password: 'short' })
      .expect(400);
    expect(Object.keys(res.body.error.details).sort()).toEqual([
      'email',
      'name',
      'password',
      'username',
    ]);
  });

  it('logs in with the right password only', async () => {
    const { input } = await registerUser();
    await request(app)
      .post('/api/auth/login')
      .send({ email: input.email, password: 'Wrong1234' })
      .expect(401);
    await request(app)
      .post('/api/auth/login')
      .send({ email: 'missing@example.com', password: 'Wrong1234' })
      .expect(401);
    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: input.email.toUpperCase(), password: input.password });
    expect(ok.status).toBe(200);
    expect(ok.headers['set-cookie']?.[0]).toMatch(/quorum_session=.*HttpOnly/);
  });

  it('verifies email with a single-use token', async () => {
    const { agent, input } = await registerUser({ verified: false });
    const token = tokenFromLatestEmail(input.email);
    const res = await request(app).post('/api/auth/verify-email').send({ token }).expect(200);
    expect(res.body.user.emailVerified).toBe(true);
    await request(app).post('/api/auth/verify-email').send({ token }).expect(400);
    await agent.post('/api/auth/resend-verification').expect(400);
  });

  it('resets the password and signs out other sessions', async () => {
    const { agent, input } = await registerUser();
    await request(app).post('/api/auth/forgot-password').send({ email: input.email }).expect(204);
    await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@example.com' })
      .expect(204);
    await waitForEmail(input.email, /Reset/);
    const token = tokenFromLatestEmail(input.email);

    await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'NewPassword9' })
      .expect(200);
    await agent.get('/api/auth/me').expect(401);
    await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'Another123' })
      .expect(400);
    await request(app)
      .post('/api/auth/login')
      .send({ email: input.email, password: input.password })
      .expect(401);
    await request(app)
      .post('/api/auth/login')
      .send({ email: input.email, password: 'NewPassword9' })
      .expect(200);
  });

  it('sign out everywhere invalidates existing sessions', async () => {
    const { agent, input } = await registerUser();
    const other = request.agent(app);
    await other
      .post('/api/auth/login')
      .send({ email: input.email, password: input.password })
      .expect(200);
    await agent.post('/api/auth/logout-all').expect(204);
    await other.get('/api/auth/me').expect(401);
  });
});
