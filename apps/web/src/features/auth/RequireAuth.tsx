import { Navigate, Outlet, useLocation } from 'react-router';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useSession } from './api';

export function RequireAuth() {
  const { data: user, isPending, isError, refetch } = useSession();
  const location = useLocation();
  if (isPending) return <LoadingState />;
  if (isError)
    return <ErrorState message="Could not reach the server." onRetry={() => refetch()} />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

export function RedirectIfAuthenticated() {
  const { data: user, isPending } = useSession();
  const location = useLocation();
  if (isPending) return <LoadingState />;
  // Signing in re-renders this guard first, so it owns the return to the protected page.
  if (user)
    return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/'} replace />;
  return <Outlet />;
}
