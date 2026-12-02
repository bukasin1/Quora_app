import { z } from 'zod';

const email = z.string().trim().toLowerCase().email('Enter a valid email address');
export const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number')
  // bcrypt ignores bytes beyond 72, so limit the UTF-8 length as well as characters.
  .refine((v) => new TextEncoder().encode(v).length <= 72, 'Password is too long');
const text = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/;

export const registerSchema = z.object({
  name: text('Name', 2, 60),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(USERNAME_PATTERN, '3–20 lowercase letters, numbers or underscores'),
  email,
  password,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const tokenSchema = z.object({ token: z.string().min(10, 'Invalid or expired link') });
export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export const resetPasswordSchema = z.object({ token: z.string().min(10), password });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const updateProfileSchema = z.object({
  name: text('Name', 2, 60),
  bio: z.string().trim().max(280, 'Bio must be at most 280 characters').default(''),
  location: z.string().trim().max(60, 'Location must be at most 60 characters').default(''),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const questionSchema = z.object({
  title: text('Title', 15, 150).refine((v) => v.endsWith('?'), 'Phrase your title as a question'),
  body: z.string().trim().max(10_000, 'Details must be at most 10,000 characters').default(''),
  categorySlug: z.string().min(1, 'Choose a category'),
});
export type QuestionInput = z.infer<typeof questionSchema>;

export const answerSchema = z.object({ body: text('Answer', 1, 10_000) });
export type AnswerInput = z.infer<typeof answerSchema>;

export const voteSchema = z.object({ value: z.union([z.literal(-1), z.literal(0), z.literal(1)]) });
export type VoteValue = z.infer<typeof voteSchema>['value'];

export const acceptAnswerSchema = z.object({ answerId: z.string().uuid().nullable() });

export const QUESTION_SORTS = ['new', 'top', 'unanswered'] as const;
export type QuestionSort = (typeof QUESTION_SORTS)[number];

export const listQuestionsSchema = z.object({
  category: z.string().optional(),
  author: z.string().optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(QUESTION_SORTS).default('new'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListQuestionsQuery = z.infer<typeof listQuestionsSchema>;
