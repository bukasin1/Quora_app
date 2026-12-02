import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import {
  acceptAnswerSchema,
  answerSchema,
  listQuestionsSchema,
  questionSchema,
  voteSchema,
  type Page,
  type QuestionDetail,
  type QuestionSummary,
} from '@quorum/shared';
import { prisma } from '../../lib/prisma';
import { body, query } from '../../middleware/validate';
import { auth, requireAuth, requireVerifiedEmail } from '../../middleware/auth';
import { badRequest, forbidden, notFound } from '../../lib/errors';
import { idParam } from '../../lib/params';
import { answerInclude, questionInclude, toAnswer, toQuestionSummary } from '../../lib/serializers';
import { castVote } from './votes';

export const questionsRouter = Router();

async function categoryIdFor(slug: string) {
  const category = await prisma.category.findUnique({ where: { slug }, select: { id: true } });
  if (!category) throw badRequest('Validation failed', { categorySlug: ['Choose a category'] });
  return category.id;
}

async function ownQuestion(id: string, userId: string) {
  const question = await prisma.question.findUnique({ where: { id } });
  if (!question) throw notFound('Question');
  if (question.authorId !== userId) throw forbidden('Only the author can do that');
  return question;
}

questionsRouter.get('/', async (req, res) => {
  const q = query(req, listQuestionsSchema);
  const where: Prisma.QuestionWhereInput = {
    ...(q.category && { category: { slug: q.category } }),
    ...(q.author && { author: { username: q.author.toLowerCase() } }),
    ...(q.sort === 'unanswered' && { answerCount: 0 }),
    ...(q.q && {
      OR: [
        { title: { contains: q.q, mode: 'insensitive' } },
        { body: { contains: q.q, mode: 'insensitive' } },
      ],
    }),
  };
  const orderBy: Prisma.QuestionOrderByWithRelationInput[] =
    q.sort === 'top' ? [{ score: 'desc' }, { createdAt: 'desc' }] : [{ createdAt: 'desc' }];
  const [total, rows] = await prisma.$transaction([
    prisma.question.count({ where }),
    prisma.question.findMany({
      where,
      orderBy,
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      include: questionInclude(req.auth?.userId),
    }),
  ]);
  const page: Page<QuestionSummary> = {
    items: rows.map(toQuestionSummary),
    page: q.page,
    pageSize: q.pageSize,
    total,
  };
  res.json(page);
});

questionsRouter.get('/:id', async (req, res) => {
  const id = idParam(req.params.id, 'Question');
  const viewerId = req.auth?.userId;
  const question = await prisma.question.findUnique({
    where: { id },
    include: {
      ...questionInclude(viewerId),
      answers: {
        include: answerInclude(viewerId),
        orderBy: [{ score: 'desc' }, { createdAt: 'asc' }],
      },
    },
  });
  if (!question) throw notFound('Question');
  const answers = question.answers.map(toAnswer);
  // Accepted answer first, then by score.
  answers.sort((a, b) => Number(b.isAccepted) - Number(a.isAccepted));
  const detail: QuestionDetail = {
    ...toQuestionSummary(question),
    body: question.body,
    editedAt: question.editedAt?.toISOString() ?? null,
    acceptedAnswerId: question.acceptedAnswerId,
    answers,
  };
  res.json(detail);
});

questionsRouter.post('/', requireAuth, requireVerifiedEmail, async (req, res) => {
  const input = body(req, questionSchema);
  const question = await prisma.question.create({
    data: {
      title: input.title,
      body: input.body,
      categoryId: await categoryIdFor(input.categorySlug),
      authorId: auth(req).userId,
    },
    include: questionInclude(auth(req).userId),
  });
  res.status(201).json(toQuestionSummary(question));
});

questionsRouter.patch('/:id', requireAuth, async (req, res) => {
  const id = idParam(req.params.id, 'Question');
  const input = body(req, questionSchema);
  await ownQuestion(id, auth(req).userId);
  const question = await prisma.question.update({
    where: { id },
    data: {
      title: input.title,
      body: input.body,
      categoryId: await categoryIdFor(input.categorySlug),
      editedAt: new Date(),
    },
    include: questionInclude(auth(req).userId),
  });
  res.json(toQuestionSummary(question));
});

questionsRouter.delete('/:id', requireAuth, async (req, res) => {
  const id = idParam(req.params.id, 'Question');
  await ownQuestion(id, auth(req).userId);
  await prisma.question.delete({ where: { id } });
  res.status(204).end();
});

questionsRouter.put('/:id/vote', requireAuth, async (req, res) => {
  const id = idParam(req.params.id, 'Question');
  const { value } = body(req, voteSchema);
  const question = await prisma.question.findUnique({ where: { id }, select: { authorId: true } });
  if (!question) throw notFound('Question');
  if (question.authorId === auth(req).userId)
    throw forbidden('You cannot vote on your own question');
  res.json(await castVote('question', id, auth(req).userId, value));
});

questionsRouter.put('/:id/accepted-answer', requireAuth, async (req, res) => {
  const id = idParam(req.params.id, 'Question');
  const { answerId } = body(req, acceptAnswerSchema);
  await ownQuestion(id, auth(req).userId);
  if (answerId) {
    const answer = await prisma.answer.findFirst({ where: { id: answerId, questionId: id } });
    if (!answer) throw badRequest('That answer does not belong to this question');
  }
  await prisma.question.update({ where: { id }, data: { acceptedAnswerId: answerId } });
  res.json({ acceptedAnswerId: answerId });
});

questionsRouter.post('/:id/answers', requireAuth, requireVerifiedEmail, async (req, res) => {
  const questionId = idParam(req.params.id, 'Question');
  const input = body(req, answerSchema);
  const exists = await prisma.question.count({ where: { id: questionId } });
  if (!exists) throw notFound('Question');
  const [answer] = await prisma.$transaction([
    prisma.answer.create({
      data: { body: input.body, questionId, authorId: auth(req).userId },
      include: answerInclude(auth(req).userId),
    }),
    prisma.question.update({ where: { id: questionId }, data: { answerCount: { increment: 1 } } }),
  ]);
  res.status(201).json(toAnswer(answer));
});
