import type { VoteResult, VoteValue } from '@quorum/shared';
import { prisma } from '../../lib/prisma';

/**
 * Sets the user's vote on a question or answer and adjusts the denormalised score.
 * The target row is locked so concurrent votes on it are applied one at a time.
 */
export async function castVote(
  target: 'question' | 'answer',
  targetId: string,
  userId: string,
  value: VoteValue,
): Promise<VoteResult> {
  return prisma.$transaction(async (tx) => {
    if (target === 'question') {
      await tx.$queryRaw`SELECT id FROM "Question" WHERE id = ${targetId} FOR UPDATE`;
      const key = { userId_questionId: { userId, questionId: targetId } };
      const previous = (await tx.questionVote.findUnique({ where: key }))?.value ?? 0;
      if (value === 0)
        await tx.questionVote.deleteMany({ where: { userId, questionId: targetId } });
      else
        await tx.questionVote.upsert({
          where: key,
          create: { userId, questionId: targetId, value },
          update: { value },
        });
      const { score } = await tx.question.update({
        where: { id: targetId },
        data: { score: { increment: value - previous } },
        select: { score: true },
      });
      return { score, viewerVote: value };
    }
    await tx.$queryRaw`SELECT id FROM "Answer" WHERE id = ${targetId} FOR UPDATE`;
    const key = { userId_answerId: { userId, answerId: targetId } };
    const previous = (await tx.answerVote.findUnique({ where: key }))?.value ?? 0;
    if (value === 0) await tx.answerVote.deleteMany({ where: { userId, answerId: targetId } });
    else
      await tx.answerVote.upsert({
        where: key,
        create: { userId, answerId: targetId, value },
        update: { value },
      });
    const { score } = await tx.answer.update({
      where: { id: targetId },
      data: { score: { increment: value - previous } },
      select: { score: true },
    });
    return { score, viewerVote: value };
  });
}
