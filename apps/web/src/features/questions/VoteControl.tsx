import { ChevronDown, ChevronUp } from 'lucide-react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import type { VoteValue } from '@quorum/shared';
import { cn } from '@/lib/utils';

interface VoteControlProps {
  score: number;
  viewerVote: VoteValue;
  onVote: (value: VoteValue) => void;
  /** null when signed out. */
  canVote: boolean | null;
  label: string;
}

export function VoteControl({ score, viewerVote, onVote, canVote, label }: VoteControlProps) {
  const navigate = useNavigate();
  const vote = (direction: 1 | -1) => {
    if (canVote === null) return navigate('/login');
    if (!canVote) return toast.info(`You can't vote on your own ${label}`);
    onVote(viewerVote === direction ? 0 : direction);
  };
  const button = 'rounded-full p-1.5 transition-colors hover:bg-brand-50 disabled:opacity-40';
  return (
    <div
      className="flex flex-col items-center gap-0.5"
      role="group"
      aria-label={`Vote on this ${label}`}
    >
      <button
        type="button"
        className={cn(button, viewerVote === 1 ? 'bg-brand-100 text-brand-700' : 'text-slate-500')}
        aria-label="Upvote"
        aria-pressed={viewerVote === 1}
        onClick={() => vote(1)}
      >
        <ChevronUp className="size-5" />
      </button>
      <span className="text-sm font-semibold tabular-nums" data-testid={`${label}-score`}>
        {score}
      </span>
      <button
        type="button"
        className={cn(button, viewerVote === -1 ? 'bg-rose-100 text-rose-700' : 'text-slate-500')}
        aria-label="Downvote"
        aria-pressed={viewerVote === -1}
        onClick={() => vote(-1)}
      >
        <ChevronDown className="size-5" />
      </button>
    </div>
  );
}
