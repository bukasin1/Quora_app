import { Router } from 'express';
import type { UserProfile } from '@quorum/shared';
import { prisma } from '../../lib/prisma';
import { notFound } from '../../lib/errors';
import { answerInclude, avatarUrl, toAnswer } from '../../lib/serializers';

export const usersRouter = Router();

usersRouter.get('/:username', async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { username: req.params.username.toLowerCase() },
    include: { _count: { select: { questions: true, answers: true } } },
  });
  if (!user) throw notFound('User');
  const [questionScore, answerScore] = await Promise.all([
    prisma.question.aggregate({ where: { authorId: user.id }, _sum: { score: true } }),
    prisma.answer.aggregate({ where: { authorId: user.id }, _sum: { score: true } }),
  ]);
  const profile: UserProfile = {
    id: user.id,
    name: user.name,
    username: user.username,
    avatarUrl: avatarUrl(user),
    bio: user.bio,
    location: user.location,
    createdAt: user.createdAt.toISOString(),
    stats: {
      questions: user._count.questions,
      answers: user._count.answers,
      reputation: (questionScore._sum.score ?? 0) + (answerScore._sum.score ?? 0),
    },
  };
  res.json(profile);
});

usersRouter.get('/:username/answers', async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { username: req.params.username.toLowerCase() },
    select: { id: true },
  });
  if (!user) throw notFound('User');
  const answers = await prisma.answer.findMany({
    where: { authorId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      ...answerInclude(req.auth?.userId),
      question: { select: { id: true, title: true } },
    },
  });
  res.json({ items: answers.map((a) => ({ ...toAnswer(a), question: a.question })) });
});

usersRouter.get('/:username/avatar', async (req, res) => {
  const avatar = await prisma.avatar.findFirst({
    where: { user: { username: req.params.username.toLowerCase() } },
  });
  if (!avatar) throw notFound('Avatar');
  // URLs carry ?v=<avatarVersion>, so the image for a given URL never changes.
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.type(avatar.mimeType).send(Buffer.from(avatar.data));
});
