import { describe, expect, it } from 'vitest';
import { listQuestionsSchema, questionSchema, registerSchema, voteSchema } from './schemas';

describe('shared schemas', () => {
  it('normalises usernames and emails', () => {
    const parsed = registerSchema.parse({
      name: 'Ada Obi',
      username: ' Ada_Obi ',
      email: ' ADA@Example.com ',
      password: 'Password123',
    });
    expect(parsed).toMatchObject({ username: 'ada_obi', email: 'ada@example.com' });
  });

  it('rejects passwords bcrypt would truncate', () => {
    const result = registerSchema.safeParse({
      name: 'Ada',
      username: 'ada',
      email: 'ada@example.com',
      password: `a1${'é'.repeat(40)}`,
    });
    expect(result.success).toBe(false);
  });

  it('requires question titles to be phrased as questions', () => {
    const result = questionSchema.safeParse({
      title: 'Tell me about TypeScript',
      categorySlug: 'technology',
    });
    expect(result.error?.flatten().fieldErrors.title).toEqual(['Phrase your title as a question']);
  });

  it('only allows -1, 0 and 1 votes', () => {
    expect(voteSchema.safeParse({ value: 1 }).success).toBe(true);
    expect(voteSchema.safeParse({ value: 2 }).success).toBe(false);
  });

  it('applies list defaults and caps page size', () => {
    expect(listQuestionsSchema.parse({})).toMatchObject({ sort: 'new', page: 1, pageSize: 20 });
    expect(listQuestionsSchema.safeParse({ pageSize: '500' }).success).toBe(false);
  });
});
