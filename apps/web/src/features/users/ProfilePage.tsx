import { Link, useParams, useSearchParams } from 'react-router';
import { CalendarDays, MapPin, MessageCircleQuestion, MessagesSquare } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Markdown } from '@/components/ui/markdown';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { cn, formatDate, timeAgo } from '@/lib/utils';
import { useViewer } from '@/features/auth/api';
import { useQuestions } from '@/features/questions/api';
import { QuestionCard } from '@/features/questions/QuestionCard';
import { useProfile, useUserAnswers } from './api';

export function ProfilePage() {
  const { username = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'answers' ? 'answers' : 'questions';
  const viewer = useViewer();
  const profile = useProfile(username);
  const questions = useQuestions({ author: username, pageSize: 50 });
  const answers = useUserAnswers(username, tab === 'answers');

  if (profile.isPending) return <LoadingState />;
  if (profile.isError) return <ErrorState message="User not found." />;
  const p = profile.data;

  return (
    <div className="mx-auto max-w-3xl">
      <Card className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <Avatar user={p} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{p.name}</h1>
          <p className="text-sm text-slate-500">@{p.username}</p>
          {p.bio && <p className="mt-2 text-sm text-slate-700">{p.bio}</p>}
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
            {p.location && (
              <span className="flex items-center gap-1">
                <MapPin className="size-3.5" aria-hidden /> {p.location}
              </span>
            )}
            <span className="flex items-center gap-1">
              <CalendarDays className="size-3.5" aria-hidden /> Joined {formatDate(p.createdAt)}
            </span>
          </div>
        </div>
        {viewer?.id === p.id && (
          <Button asChild variant="secondary" size="sm">
            <Link to="/settings">Edit profile</Link>
          </Button>
        )}
      </Card>

      <dl className="mt-4 grid grid-cols-3 gap-3">
        {[
          ['Reputation', p.stats.reputation],
          ['Questions', p.stats.questions],
          ['Answers', p.stats.answers],
        ].map(([label, value]) => (
          <Card key={label} className="px-4 py-3 text-center">
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </Card>
        ))}
      </dl>

      <Card className="mt-6">
        <div role="tablist" className="flex gap-1 border-b border-slate-100 px-3 pt-3">
          {(['questions', 'answers'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setParams(t === 'questions' ? {} : { tab: t })}
              className={cn(
                '-mb-px border-b-2 px-3 pb-2.5 text-sm font-medium capitalize',
                tab === t ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500',
              )}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === 'questions' ? (
          questions.isPending ? (
            <LoadingState />
          ) : !questions.data?.items.length ? (
            <EmptyState icon={MessageCircleQuestion} title="No questions yet" />
          ) : (
            <div className="divide-y divide-slate-100">
              {questions.data.items.map((q) => (
                <QuestionCard key={q.id} question={q} />
              ))}
            </div>
          )
        ) : answers.isPending ? (
          <LoadingState />
        ) : !answers.data?.length ? (
          <EmptyState icon={MessagesSquare} title="No answers yet" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {answers.data.map((a) => (
              <li key={a.id} className="px-5 py-4">
                <Link
                  to={`/questions/${a.question.id}`}
                  className="font-medium hover:text-brand-700"
                >
                  {a.question.title}
                </Link>
                <Markdown className="prose-sm mt-1 line-clamp-3 text-slate-600">{a.body}</Markdown>
                <p className="mt-2 text-xs text-slate-500">
                  {a.score} votes · answered {timeAgo(a.createdAt)} {a.isAccepted && '· ✓ accepted'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
