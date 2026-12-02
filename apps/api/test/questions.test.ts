import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, askQuestion, registerUser } from './helpers';

describe('questions', () => {
  it('requires a verified email to post', async () => {
    const { agent } = await registerUser({ verified: false });
    const res = await agent
      .post('/api/questions')
      .send({ title: 'Can unverified users post questions?', categorySlug: 'technology' })
      .expect(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
    await request(app).post('/api/questions').send({}).expect(401);
  });

  it('validates titles and categories', async () => {
    const { agent } = await registerUser();
    const res = await agent
      .post('/api/questions')
      .send({ title: 'Too short', categorySlug: 'nope' })
      .expect(400);
    expect(res.body.error.details.title).toBeDefined();
    const badCategory = await agent
      .post('/api/questions')
      .send({ title: 'Is this a valid category or not?', categorySlug: 'nope' })
      .expect(400);
    expect(badCategory.body.error.details.categorySlug).toEqual(['Choose a category']);
  });

  it('lists, filters, searches and paginates publicly', async () => {
    const { agent } = await registerUser();
    await askQuestion(agent, { title: 'What makes PostgreSQL indexes fast?' });
    await askQuestion(agent, {
      title: 'Why do black holes evaporate slowly?',
      categorySlug: 'science',
    });
    await askQuestion(agent, { title: 'How do I profile a slow React render?' });

    const all = await request(app).get('/api/questions').expect(200);
    expect(all.body.total).toBe(3);
    expect(all.body.items[0].title).toBe('How do I profile a slow React render?');

    const science = await request(app).get('/api/questions?category=science').expect(200);
    expect(science.body.items.map((q: { title: string }) => q.title)).toEqual([
      'Why do black holes evaporate slowly?',
    ]);

    const search = await request(app).get('/api/questions?q=postgresql').expect(200);
    expect(search.body.total).toBe(1);

    const paged = await request(app).get('/api/questions?pageSize=2&page=2').expect(200);
    expect(paged.body.items).toHaveLength(1);
  });

  it('only lets the author edit or delete', async () => {
    const author = await registerUser();
    const other = await registerUser();
    const q = await askQuestion(author.agent);
    const update = { title: 'How do I write a great integration test?', categorySlug: 'science' };
    await other.agent.patch(`/api/questions/${q.id}`).send(update).expect(403);
    const edited = await author.agent.patch(`/api/questions/${q.id}`).send(update).expect(200);
    expect(edited.body.category.slug).toBe('science');
    await other.agent.delete(`/api/questions/${q.id}`).expect(403);
    await author.agent.delete(`/api/questions/${q.id}`).expect(204);
    await request(app).get(`/api/questions/${q.id}`).expect(404);
    await request(app).get('/api/questions/not-a-uuid').expect(404);
  });
});

describe('answers, votes and accepted answers', () => {
  it('counts answers and orders the accepted answer first', async () => {
    const asker = await registerUser();
    const a = await registerUser();
    const b = await registerUser();
    const q = await askQuestion(asker.agent);

    const first = await a.agent
      .post(`/api/questions/${q.id}/answers`)
      .send({ body: 'Use a real database.' })
      .expect(201);
    const second = await b.agent
      .post(`/api/questions/${q.id}/answers`)
      .send({ body: 'Test behaviour, not implementation.' })
      .expect(201);
    await a.agent.put(`/api/answers/${second.body.id}/vote`).send({ value: 1 }).expect(200);

    await a.agent
      .put(`/api/questions/${q.id}/accepted-answer`)
      .send({ answerId: first.body.id })
      .expect(403);
    await asker.agent
      .put(`/api/questions/${q.id}/accepted-answer`)
      .send({ answerId: first.body.id })
      .expect(200);

    const detail = await request(app).get(`/api/questions/${q.id}`).expect(200);
    expect(detail.body.answerCount).toBe(2);
    expect(detail.body.hasAcceptedAnswer).toBe(true);
    expect(detail.body.answers.map((x: { id: string }) => x.id)).toEqual([
      first.body.id,
      second.body.id,
    ]);

    await a.agent.delete(`/api/answers/${first.body.id}`).expect(204);
    const after = await request(app).get(`/api/questions/${q.id}`).expect(200);
    expect(after.body.answerCount).toBe(1);
    expect(after.body.acceptedAnswerId).toBeNull();
  });

  it('applies, changes and removes votes without double counting', async () => {
    const asker = await registerUser();
    const voter = await registerUser();
    const q = await askQuestion(asker.agent);

    await asker.agent.put(`/api/questions/${q.id}/vote`).send({ value: 1 }).expect(403);
    expect((await voter.agent.put(`/api/questions/${q.id}/vote`).send({ value: 1 })).body).toEqual({
      score: 1,
      viewerVote: 1,
    });
    expect(
      (await voter.agent.put(`/api/questions/${q.id}/vote`).send({ value: 1 })).body.score,
    ).toBe(1);
    expect(
      (await voter.agent.put(`/api/questions/${q.id}/vote`).send({ value: -1 })).body.score,
    ).toBe(-1);
    expect(
      (await voter.agent.put(`/api/questions/${q.id}/vote`).send({ value: 0 })).body.score,
    ).toBe(0);
    await voter.agent.put(`/api/questions/${q.id}/vote`).send({ value: 2 }).expect(400);

    const concurrent = await Promise.all(
      Array.from({ length: 5 }, () =>
        voter.agent.put(`/api/questions/${q.id}/vote`).send({ value: 1 }),
      ),
    );
    expect(concurrent.every((r) => r.status === 200)).toBe(true);
    const detail = await voter.agent.get(`/api/questions/${q.id}`).expect(200);
    expect(detail.body).toMatchObject({ score: 1, viewerVote: 1 });
  });
});
