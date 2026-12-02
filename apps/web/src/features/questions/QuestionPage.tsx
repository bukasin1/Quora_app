import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, CheckCircle2, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { answerSchema, type Answer, type AnswerInput, type QuestionDetail } from '@quorum/shared';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Textarea } from '@/components/ui/input';
import { Markdown } from '@/components/ui/markdown';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { ApiError } from '@/lib/api';
import { applyServerErrors } from '@/lib/forms';
import { cn, formatDate, pluralize, timeAgo } from '@/lib/utils';
import { useViewer } from '@/features/auth/api';
import { useAnswerMutations, useDeleteQuestion, useQuestion, useVote } from './api';
import { VoteControl } from './VoteControl';

export function QuestionPage() {
  const { id = '' } = useParams();
  const question = useQuestion(id);
  if (question.isPending) return <LoadingState />;
  if (question.isError) {
    const missing = question.error instanceof ApiError && question.error.status === 404;
    return (
      <ErrorState
        message={
          missing ? 'This question does not exist or was deleted.' : 'Could not load the question.'
        }
        onRetry={missing ? undefined : () => question.refetch()}
      />
    );
  }
  return <QuestionView question={question.data} />;
}

function QuestionView({ question: q }: { question: QuestionDetail }) {
  const viewer = useViewer();
  const navigate = useNavigate();
  const vote = useVote({ kind: 'question', id: q.id, questionId: q.id });
  const remove = useDeleteQuestion();
  const isAuthor = viewer?.id === q.author.id;

  const deleteQuestion = () => {
    if (!window.confirm('Delete this question and all of its answers?')) return;
    remove.mutate(q.id, {
      onSuccess: () => {
        toast.success('Question deleted');
        navigate('/');
      },
    });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Card className="flex gap-4 p-5 sm:p-6">
        <VoteControl
          score={q.score}
          viewerVote={q.viewerVote}
          canVote={viewer ? !isAuthor : null}
          onVote={(v) => vote.mutate(v)}
          label="question"
        />
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Link to={`/c/${q.category.slug}`}>
              <Badge tone="info">{q.category.name}</Badge>
            </Link>
            <span>Asked {timeAgo(q.createdAt)}</span>
            {q.editedAt && <span>· edited {timeAgo(q.editedAt)}</span>}
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            {q.title}
          </h1>
          {q.body && <Markdown className="mt-4">{q.body}</Markdown>}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <AuthorLine author={q.author} date={q.createdAt} verb="asked" />
            {isAuthor && (
              <div className="flex gap-1">
                <Button asChild variant="ghost" size="sm">
                  <Link to={`/questions/${q.id}/edit`}>
                    <Pencil /> Edit
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-rose-600"
                  onClick={deleteQuestion}
                  loading={remove.isPending}
                >
                  <Trash2 /> Delete
                </Button>
              </div>
            )}
          </div>
        </div>
      </Card>

      <h2 className="mt-8 mb-3 text-lg font-semibold">{pluralize(q.answerCount, 'answer')}</h2>
      <div className="space-y-3">
        {q.answers.map((a) => (
          <AnswerItem key={a.id} answer={a} question={q} />
        ))}
      </div>

      <AnswerComposer questionId={q.id} />
    </div>
  );
}

function AuthorLine({
  author,
  date,
  verb,
}: {
  author: QuestionDetail['author'];
  date: string;
  verb: string;
}) {
  return (
    <Link to={`/u/${author.username}`} className="flex items-center gap-2 text-sm">
      <Avatar user={author} />
      <span>
        <span className="block font-medium text-slate-900">{author.name}</span>
        <span className="block text-xs text-slate-500">
          {verb} {formatDate(date)}
        </span>
      </span>
    </Link>
  );
}

function AnswerItem({ answer: a, question: q }: { answer: Answer; question: QuestionDetail }) {
  const viewer = useViewer();
  const vote = useVote({ kind: 'answer', id: a.id, questionId: q.id });
  const { update, remove, accept } = useAnswerMutations(q.id);
  const [editing, setEditing] = useState(false);
  const isAuthor = viewer?.id === a.author.id;
  const isAsker = viewer?.id === q.author.id;

  return (
    <Card
      data-testid="answer"
      className={cn('flex gap-4 p-5', a.isAccepted && 'border-emerald-300 ring-1 ring-emerald-200')}
    >
      <div className="flex flex-col items-center gap-2">
        <VoteControl
          score={a.score}
          viewerVote={a.viewerVote}
          canVote={viewer ? !isAuthor : null}
          onVote={(v) => vote.mutate(v)}
          label="answer"
        />
        {isAsker ? (
          <button
            type="button"
            onClick={() => accept.mutate(a.isAccepted ? null : a.id)}
            className={cn(
              'rounded-full p-1.5',
              a.isAccepted ? 'text-emerald-600' : 'text-slate-300 hover:text-emerald-600',
            )}
            aria-label={a.isAccepted ? 'Unaccept answer' : 'Accept answer'}
            title={a.isAccepted ? 'Unaccept answer' : 'Accept this answer'}
          >
            <CheckCircle2 className="size-6" />
          </button>
        ) : (
          a.isAccepted && (
            <CheckCircle2 className="size-6 text-emerald-600" aria-label="Accepted answer" />
          )
        )}
      </div>
      <div className="min-w-0 flex-1">
        {a.isAccepted && (
          <p className="mb-2 flex items-center gap-1 text-xs font-medium text-emerald-700">
            <Check className="size-3.5" aria-hidden /> Accepted answer
          </p>
        )}
        {editing ? (
          <AnswerForm
            defaultValue={a.body}
            submitLabel="Save"
            pending={update.isPending}
            onCancel={() => setEditing(false)}
            onSubmit={(body, setError) =>
              update.mutate(
                { id: a.id, body },
                { onSuccess: () => setEditing(false), onError: setError },
              )
            }
          />
        ) : (
          <Markdown>{a.body}</Markdown>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <AuthorLine author={a.author} date={a.createdAt} verb="answered" />
          {isAuthor && !editing && (
            <div className="flex gap-1">
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                <Pencil /> Edit
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-rose-600"
                loading={remove.isPending}
                onClick={() => window.confirm('Delete this answer?') && remove.mutate(a.id)}
              >
                <Trash2 /> Delete
              </Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function AnswerComposer({ questionId }: { questionId: string }) {
  const viewer = useViewer();
  const { create } = useAnswerMutations(questionId);
  const [formKey, setFormKey] = useState(0);

  if (!viewer) {
    return (
      <Card className="mt-6 p-6 text-center text-sm text-slate-600">
        <Link to="/login" className="font-medium text-brand-700 hover:underline">
          Sign in
        </Link>{' '}
        to share an answer.
      </Card>
    );
  }
  return (
    <Card className="mt-6 p-5">
      <h2 className="mb-3 font-semibold">Your answer</h2>
      {!viewer.emailVerified ? (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Confirm your email address to answer questions.
        </p>
      ) : (
        <AnswerForm
          key={formKey}
          submitLabel="Post answer"
          pending={create.isPending}
          onSubmit={(body, setError) =>
            create.mutate(body, {
              onSuccess: () => {
                toast.success('Answer posted');
                setFormKey((k) => k + 1);
              },
              onError: setError,
            })
          }
        />
      )}
    </Card>
  );
}

function AnswerForm({
  defaultValue = '',
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: {
  defaultValue?: string;
  submitLabel: string;
  pending: boolean;
  onSubmit: (body: string, onError: (err: unknown) => void) => void;
  onCancel?: () => void;
}) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<AnswerInput>({
    resolver: zodResolver(answerSchema),
    defaultValues: { body: defaultValue },
  });
  return (
    <form
      onSubmit={handleSubmit((v) => onSubmit(v.body, (err) => applyServerErrors(err, setError)))}
      className="space-y-3"
      noValidate
    >
      <FormField
        label="Answer"
        error={errors.body?.message}
        hint="Markdown supported"
        className="[&>label]:sr-only"
      >
        <Textarea rows={6} placeholder="Share what you know…" {...register('body')} />
      </FormField>
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="sm" loading={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
