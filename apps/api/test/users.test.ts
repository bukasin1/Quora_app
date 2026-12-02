import { describe, expect, it } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import { app, askQuestion, registerUser } from './helpers';

const png = () =>
  sharp({ create: { width: 600, height: 400, channels: 3, background: '#4f46e5' } })
    .png()
    .toBuffer();

describe('profiles and avatars', () => {
  it('updates the profile and exposes public stats', async () => {
    const { agent, user } = await registerUser();
    const other = await registerUser();
    const q = await askQuestion(agent);
    await other.agent.put(`/api/questions/${q.id}/vote`).send({ value: 1 }).expect(200);

    await agent
      .patch('/api/me')
      .send({ name: 'Ada Lovelace', bio: 'Analyst', location: 'London' })
      .expect(200);
    const profile = await request(app).get(`/api/users/${user.username}`).expect(200);
    expect(profile.body).toMatchObject({
      name: 'Ada Lovelace',
      bio: 'Analyst',
      stats: { questions: 1, answers: 0, reputation: 1 },
    });
    expect(profile.body).not.toHaveProperty('email');
  });

  it('resizes uploaded avatars to 256px WebP and serves them', async () => {
    const { agent, user } = await registerUser();
    const res = await agent
      .put('/api/me/avatar')
      .attach('avatar', await png(), 'me.png')
      .expect(200);
    expect(res.body.user.avatarUrl).toBe(`/api/users/${user.username}/avatar?v=1`);

    const image = await request(app).get(res.body.user.avatarUrl).buffer(true).expect(200);
    expect(image.headers['content-type']).toBe('image/webp');
    const meta = await sharp(image.body as Buffer).metadata();
    expect([meta.width, meta.height]).toEqual([256, 256]);

    await agent.delete('/api/me/avatar').expect(200);
    await request(app).get(`/api/users/${user.username}/avatar`).expect(404);
  });

  it('rejects files that are not images', async () => {
    const { agent } = await registerUser();
    const res = await agent
      .put('/api/me/avatar')
      .attach('avatar', Buffer.from('<script>alert(1)</script>'), 'evil.png')
      .expect(400);
    expect(res.body.error.message).toBe('That file is not a supported image');
    await request(app).put('/api/me/avatar').expect(401);
  });
});
