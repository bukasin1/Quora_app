import { useEffect, useState, type FormEvent } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router';
import { LogOut, PenSquare, Search, Settings, User } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownItem,
  DropdownLabel,
  DropdownMenu,
  DropdownSeparator,
} from '@/components/ui/dropdown-menu';
import { useLogout, useResendVerification, useViewer } from '@/features/auth/api';
import { Logo } from './Logo';

export function Layout() {
  const viewer = useViewer();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const logout = useLogout();
  const resend = useResendVerification();

  useEffect(() => setSearch(params.get('q') ?? ''), [params]);

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    navigate(q ? `/?q=${encodeURIComponent(q)}` : '/');
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Link to="/" aria-label="Quorum home">
            <Logo />
          </Link>
          <form
            onSubmit={submitSearch}
            role="search"
            className="relative ml-auto max-w-md flex-1 sm:ml-4"
          >
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions"
              aria-label="Search questions"
              className="h-10 w-full rounded-full border border-slate-200 bg-slate-50 pr-4 pl-9 text-sm focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </form>
          <div className="flex items-center gap-2 sm:ml-auto">
            {viewer ? (
              <>
                <Button asChild size="sm" className="hidden sm:inline-flex">
                  <Link to="/ask">
                    <PenSquare /> Ask
                  </Link>
                </Button>
                <DropdownMenu
                  trigger={
                    <button className="rounded-full" aria-label="Account menu">
                      <Avatar user={viewer} />
                    </button>
                  }
                >
                  <DropdownLabel>
                    <p className="text-sm font-medium">{viewer.name}</p>
                    <p className="text-xs text-slate-500">@{viewer.username}</p>
                  </DropdownLabel>
                  <DropdownSeparator />
                  <DropdownItem onSelect={() => navigate('/ask')} className="sm:hidden">
                    <PenSquare /> Ask a question
                  </DropdownItem>
                  <DropdownItem onSelect={() => navigate(`/u/${viewer.username}`)}>
                    <User /> Profile
                  </DropdownItem>
                  <DropdownItem onSelect={() => navigate('/settings')}>
                    <Settings /> Settings
                  </DropdownItem>
                  <DropdownSeparator />
                  <DropdownItem
                    onSelect={() => logout.mutate(undefined, { onSuccess: () => navigate('/') })}
                  >
                    <LogOut /> Sign out
                  </DropdownItem>
                </DropdownMenu>
              </>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/login" state={{ from: location.pathname }}>
                    Sign in
                  </Link>
                </Button>
                <Button asChild size="sm" className="hidden sm:inline-flex">
                  <Link to="/register">Join</Link>
                </Button>
              </>
            )}
          </div>
        </div>
        {viewer && !viewer.emailVerified && (
          <div
            className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900"
            role="status"
          >
            Confirm your email ({viewer.email}) to ask and answer.{' '}
            <button
              className="font-medium underline disabled:opacity-50"
              disabled={resend.isPending}
              onClick={() =>
                resend.mutate(undefined, {
                  onSuccess: () => toast.success('Confirmation email sent'),
                  onError: (err) => toast.error(err.message),
                })
              }
            >
              Resend email
            </button>
          </div>
        )}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
