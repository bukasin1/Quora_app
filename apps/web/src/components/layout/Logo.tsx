import { cn } from '@/lib/utils';

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <rect width="32" height="32" rx="8" className="fill-brand-600" />
        <path
          d="M16 7a9 9 0 0 1 6.36 15.36l2.35 2.35-2 2-2.53-2.53A9 9 0 1 1 16 7zm0 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"
          className="fill-white"
        />
      </svg>
      <span className="text-lg font-semibold tracking-tight text-slate-900">Quorum</span>
    </span>
  );
}
