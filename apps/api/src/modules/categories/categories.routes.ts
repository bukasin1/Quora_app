import { Router } from 'express';
import type { Category } from '@quorum/shared';
import { prisma } from '../../lib/prisma';

export const categoriesRouter = Router();

categoriesRouter.get('/', async (_req, res) => {
  const categories = await prisma.category.findMany({
    orderBy: { position: 'asc' },
    include: { _count: { select: { questions: true } } },
  });
  const items: Category[] = categories.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    questionCount: c._count.questions,
  }));
  res.json({ items });
});
