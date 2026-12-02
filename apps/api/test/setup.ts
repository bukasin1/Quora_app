import { afterAll, beforeEach } from 'vitest';
import { prisma } from '../src/lib/prisma';

process.env.NODE_ENV = 'test';

beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "AnswerVote", "QuestionVote", "Answer", "Question", "EmailToken", "Avatar", "User", "Category" CASCADE',
  );
  await prisma.category.createMany({
    data: [
      { slug: 'technology', name: 'Technology', position: 0 },
      { slug: 'science', name: 'Science', position: 1 },
    ],
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});
