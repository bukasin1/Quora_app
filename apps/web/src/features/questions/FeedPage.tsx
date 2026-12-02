import { Link, useParams, useSearchParams } from 'react-router';
import { MessageCircleQuestion, PenSquare } from 'lucide-react';
import { QUESTION_SORTS, type QuestionSort } from '@quorum/shared';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { cn, pluralize } from '@/lib/utils';
import { useCategories, useQuestions } from './api';
import { QuestionCard } from './QuestionCard';

const SORT_LABELS: Record<QuestionSort, string> = {
  new: 'Newest',
  top: 'Top',
  unanswered: 'Unanswered',
};
const PAGE_SIZE = 10;

export function FeedPage() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const sort = (QUESTION_SORTS as readonly string[]).includes(params.get('sort') ?? '')
    ? (params.get('sort') as QuestionSort)
    : 'new';
  const q = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const categories = useCategories();
  const questions = useQuestions({
    category: slug,
    sort,
    q: q || undefined,
    page,
    pageSize: PAGE_SIZE,
  });
  const category = categories.data?.find((c) => c.slug === slug);
  const totalPages = Math.max(1, Math.ceil((questions.data?.total ?? 0) / PAGE_SIZE));

  const update = (next: Record<string, string | undefined>) => {
    const merged = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v) merged.set(k, v);
      else merged.delete(k);
    }
    setParams(merged);
  };

  const title = q ? `Results for “${q}”` : category ? category.name : 'All questions';

  return (
    <div className="grid gap-8 lg:grid-cols-[13rem_1fr]">
      <nav aria-label="Categories" className="hidden lg:block">
        <p className="mb-2 px-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">
          Categories
        </p>
        <ul className="space-y-0.5">
          <li>
            <CategoryLink to="/" active={!slug} label="All questions" />
          </li>
          {categories.data?.map((c) => (
            <li key={c.id}>
              <CategoryLink
                to={`/c/${c.slug}`}
                active={c.slug === slug}
                label={c.name}
                count={c.questionCount}
              />
            </li>
          ))}
        </ul>
      </nav>

      <section className="min-w-0">
        <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-1 text-sm text-slate-500">
              {category?.description ??
                (questions.data ? pluralize(questions.data.total, 'question') : ' ')}
            </p>
          </div>
          <Button asChild>
            <Link to="/ask">
              <PenSquare /> Ask a question
            </Link>
          </Button>
        </div>

        <div className="mb-4 flex gap-2 overflow-x-auto lg:hidden">
          <MobileChip to="/" active={!slug} label="All" />
          {categories.data?.map((c) => (
            <MobileChip key={c.id} to={`/c/${c.slug}`} active={c.slug === slug} label={c.name} />
          ))}
        </div>

        <Card>
          <div
            role="tablist"
            aria-label="Sort questions"
            className="flex gap-1 border-b border-slate-100 px-3 pt-3"
          >
            {QUESTION_SORTS.map((s) => (
              <button
                key={s}
                role="tab"
                aria-selected={sort === s}
                onClick={() => update({ sort: s === 'new' ? undefined : s, page: undefined })}
                className={cn(
                  '-mb-px border-b-2 px-3 pb-2.5 text-sm font-medium',
                  sort === s
                    ? 'border-brand-600 text-brand-700'
                    : 'border-transparent text-slate-500 hover:text-slate-900',
                )}
              >
                {SORT_LABELS[s]}
              </button>
            ))}
          </div>
          {questions.isPending ? (
            <LoadingState />
          ) : questions.isError ? (
            <ErrorState message="Could not load questions." onRetry={() => questions.refetch()} />
          ) : questions.data.items.length === 0 ? (
            <EmptyState
              icon={MessageCircleQuestion}
              title={q ? 'No matching questions' : 'No questions yet'}
              description={q ? 'Try different keywords.' : 'Be the first to ask something here.'}
              action={
                <Button asChild variant="secondary">
                  <Link to="/ask">Ask a question</Link>
                </Button>
              }
            />
          ) : (
            <div
              className={cn(
                'divide-y divide-slate-100',
                questions.isPlaceholderData && 'opacity-60',
              )}
            >
              {questions.data.items.map((item) => (
                <QuestionCard key={item.id} question={item} />
              ))}
            </div>
          )}
        </Card>

        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between text-sm">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => update({ page: String(page - 1) })}
            >
              Previous
            </Button>
            <span className="text-slate-500">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => update({ page: String(page + 1) })}
            >
              Next
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}

function CategoryLink({
  to,
  active,
  label,
  count,
}: {
  to: string;
  active: boolean;
  label: string;
  count?: number;
}) {
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center justify-between rounded-lg px-3 py-2 text-sm',
        active ? 'bg-brand-50 font-medium text-brand-700' : 'text-slate-600 hover:bg-slate-100',
      )}
    >
      {label}
      {count !== undefined && <span className="text-xs text-slate-400">{count}</span>}
    </Link>
  );
}

function MobileChip({ to, active, label }: { to: string; active: boolean; label: string }) {
  return (
    <Link
      to={to}
      className={cn(
        'shrink-0 rounded-full border px-3 py-1 text-sm',
        active
          ? 'border-brand-600 bg-brand-50 text-brand-700'
          : 'border-slate-200 bg-white text-slate-600',
      )}
    >
      {label}
    </Link>
  );
}
