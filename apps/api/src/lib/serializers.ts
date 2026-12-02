import type { Prisma } from '@prisma/client';
import type { Answer, QuestionSummary, SessionUser, UserSummary, VoteValue } from '@quorum/shared';

export const userSummarySelect = {
  id: true,
  name: true,
  username: true,
  avatarVersion: true,
} as const;

type UserSummaryRow = Prisma.UserGetPayload<{ select: typeof userSummarySelect }>;

export const avatarUrl = (u: { username: string; avatarVersion: number }) =>
  u.avatarVersion > 0 ? `/api/users/${u.username}/avatar?v=${u.avatarVersion}` : null;

export const toUserSummary = (u: UserSummaryRow): UserSummary => ({
  id: u.id,
  name: u.name,
  username: u.username,
  avatarUrl: avatarUrl(u),
});

export function toSessionUser(u: Prisma.UserGetPayload<Record<string, never>>): SessionUser {
  return {
    ...toUserSummary(u),
    email: u.email,
    emailVerified: Boolean(u.emailVerifiedAt),
    bio: u.bio,
    location: u.location,
    createdAt: u.createdAt.toISOString(),
  };
}

const viewerVote = (votes?: { value: number }[]): VoteValue =>
  (votes?.[0]?.value ?? 0) as VoteValue;

/** Include for question queries; `votes` is narrowed to the viewer's own vote. */
export const questionInclude = (viewerId?: string) =>
  ({
    author: { select: userSummarySelect },
    category: { select: { slug: true, name: true } },
    votes: { where: { userId: viewerId ?? '' }, select: { value: true } },
  }) satisfies Prisma.QuestionInclude;

type QuestionRow = Prisma.QuestionGetPayload<{ include: ReturnType<typeof questionInclude> }>;

const excerpt = (body: string) => {
  const plain = body
    .replace(/[#*_`>[\]()!-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > 220 ? `${plain.slice(0, 217)}…` : plain;
};

export const toQuestionSummary = (q: QuestionRow): QuestionSummary => ({
  id: q.id,
  title: q.title,
  excerpt: excerpt(q.body),
  category: q.category,
  author: toUserSummary(q.author),
  score: q.score,
  answerCount: q.answerCount,
  hasAcceptedAnswer: Boolean(q.acceptedAnswerId),
  viewerVote: viewerVote(q.votes),
  createdAt: q.createdAt.toISOString(),
});

export const answerInclude = (viewerId?: string) =>
  ({
    author: { select: userSummarySelect },
    votes: { where: { userId: viewerId ?? '' }, select: { value: true } },
    acceptedOn: { select: { id: true } },
  }) satisfies Prisma.AnswerInclude;

type AnswerRow = Prisma.AnswerGetPayload<{ include: ReturnType<typeof answerInclude> }>;

export const toAnswer = (a: AnswerRow): Answer => ({
  id: a.id,
  questionId: a.questionId,
  body: a.body,
  author: toUserSummary(a.author),
  score: a.score,
  viewerVote: viewerVote(a.votes),
  isAccepted: Boolean(a.acceptedOn),
  createdAt: a.createdAt.toISOString(),
  editedAt: a.editedAt?.toISOString() ?? null,
});
