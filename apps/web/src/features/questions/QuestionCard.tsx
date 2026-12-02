import { Link } from 'react-router';
import { CheckCircle2, MessageSquare } from 'lucide-react';
import type { QuestionSummary } from '@quorum/shared';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { cn, pluralize, timeAgo } from '@/lib/utils';

export function QuestionCard({ question: q }: { question: QuestionSummary }) {
  return (
    <article className="flex gap-4 px-5 py-4" data-testid="question-card">
      <div className="hidden w-16 shrink-0 flex-col items-end gap-1 text-sm text-slate-500 sm:flex">
        <span>
          <span className="font-semibold text-slate-900">{q.score}</span>{' '}
          {q.score === 1 ? 'vote' : 'votes'}
        </span>
        <span
          className={cn(
            'flex items-center gap-1 rounded px-1.5',
            q.hasAcceptedAnswer && 'bg-emerald-50 text-emerald-700',
          )}
        >
          {q.hasAcceptedAnswer && (
            <CheckCircle2 className="size-3.5" aria-label="Has accepted answer" />
          )}
          {q.answerCount}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="font-medium text-slate-900">
          <Link to={`/questions/${q.id}`} className="hover:text-brand-700">
            {q.title}
          </Link>
        </h3>
        {q.excerpt && <p className="mt-1 line-clamp-2 text-sm text-slate-600">{q.excerpt}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-500">
          <Link to={`/c/${q.category.slug}`}>
            <Badge tone="info">{q.category.name}</Badge>
          </Link>
          <Link
            to={`/u/${q.author.username}`}
            className="flex items-center gap-1.5 hover:text-slate-900"
          >
            <Avatar user={q.author} size="sm" />
            {q.author.name}
          </Link>
          <span>asked {timeAgo(q.createdAt)}</span>
          <span className="flex items-center gap-1 sm:hidden">
            <MessageSquare className="size-3.5" aria-hidden /> {pluralize(q.answerCount, 'answer')}{' '}
            · {q.score} votes
          </span>
        </div>
      </div>
    </article>
  );
}
