import type { VoteValue } from './schemas';

export interface UserSummary {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
}

export interface SessionUser extends UserSummary {
  email: string;
  emailVerified: boolean;
  bio: string;
  location: string;
  createdAt: string;
}

export interface UserProfile extends UserSummary {
  bio: string;
  location: string;
  createdAt: string;
  stats: { questions: number; answers: number; reputation: number };
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  questionCount: number;
}

export interface QuestionSummary {
  id: string;
  title: string;
  excerpt: string;
  category: { slug: string; name: string };
  author: UserSummary;
  score: number;
  answerCount: number;
  hasAcceptedAnswer: boolean;
  viewerVote: VoteValue;
  createdAt: string;
}

export interface Answer {
  id: string;
  questionId: string;
  body: string;
  author: UserSummary;
  score: number;
  viewerVote: VoteValue;
  isAccepted: boolean;
  createdAt: string;
  editedAt: string | null;
}

export interface QuestionDetail extends QuestionSummary {
  body: string;
  editedAt: string | null;
  acceptedAnswerId: string | null;
  answers: Answer[];
}

export interface UserAnswer extends Answer {
  question: { id: string; title: string };
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface VoteResult {
  score: number;
  viewerVote: VoteValue;
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: Record<string, string[]> };
}
