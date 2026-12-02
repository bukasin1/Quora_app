import type { UserSummary } from '@quorum/shared';
import { cn, initials } from '@/lib/utils';

const sizes = { sm: 'size-6 text-[10px]', md: 'size-9 text-xs', lg: 'size-20 text-2xl' };

export function Avatar({
  user,
  size = 'md',
  className,
}: {
  user: Pick<UserSummary, 'name' | 'avatarUrl'>;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const base = cn('shrink-0 rounded-full', sizes[size], className);
  if (user.avatarUrl) {
    return <img src={user.avatarUrl} alt="" className={cn(base, 'object-cover')} />;
  }
  return (
    <span
      aria-hidden
      className={cn(
        base,
        'flex items-center justify-center bg-brand-100 font-semibold text-brand-700',
      )}
    >
      {initials(user.name)}
    </span>
  );
}
