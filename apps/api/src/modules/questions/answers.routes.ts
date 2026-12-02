import { Router } from 'express';
import { answerSchema, voteSchema } from '@quorum/shared';
import { prisma } from '../../lib/prisma';
import { body } from '../../middleware/validate';
import { auth, requireAuth } from '../../middleware/auth';
import { forbidden, notFound } from '../../lib/errors';
import { idParam } from '../../lib/params';
import { answerInclude, toAnswer } from '../../lib/serializers';
import { castVote } from './votes';

export const answersRouter = Router();
answersRouter.use(requireAuth);

async function findAnswer(id: string) {
  const answer = await prisma.answer.findUnique({ where: { id } });
  if (!answer) throw notFound('Answer');
  return answer;
}

answersRouter.patch('/:id', async (req, res) => {
  const id = idParam(req.params.id, 'Answer');
  const input = body(req, answerSchema);
  const answer = await findAnswer(id);
  if (answer.authorId !== auth(req).userId) throw forbidden('Only the author can do that');
  const updated = await prisma.answer.update({
    where: { id },
    data: { body: input.body, editedAt: new Date() },
    include: answerInclude(auth(req).userId),
  });
  res.json(toAnswer(updated));
});

answersRouter.delete('/:id', async (req, res) => {
  const id = idParam(req.params.id, 'Answer');
  const answer = await findAnswer(id);
  if (answer.authorId !== auth(req).userId) throw forbidden('Only the author can do that');
  await prisma.$transaction([
    prisma.answer.delete({ where: { id } }),
    prisma.question.update({
      where: { id: answer.questionId },
      data: { answerCount: { decrement: 1 } },
    }),
  ]);
  res.status(204).end();
});

answersRouter.put('/:id/vote', async (req, res) => {
  const id = idParam(req.params.id, 'Answer');
  const { value } = body(req, voteSchema);
  const answer = await findAnswer(id);
  if (answer.authorId === auth(req).userId) throw forbidden('You cannot vote on your own answer');
  res.json(await castVote('answer', id, auth(req).userId, value));
});
