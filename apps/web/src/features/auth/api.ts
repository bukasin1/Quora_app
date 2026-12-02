import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  SessionUser,
} from '@quorum/shared';
import { api, ApiError } from '@/lib/api';

export const sessionKey = ['session'] as const;

export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: async () => {
      try {
        return (await api.get<{ user: SessionUser }>('/auth/me')).user;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: Infinity,
  });
}

/** The signed-in user, or null for visitors. */
export const useViewer = () => useSession().data ?? null;

/** Returns the signed-in user; only use beneath <RequireAuth>. */
export function useUser(): SessionUser {
  const { data } = useSession();
  if (!data) throw new Error('useUser called outside an authenticated route');
  return data;
}

function useSessionMutation<TInput>(path: string, opts: { resetCache?: boolean } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: TInput) => api.post<{ user: SessionUser }>(path, input),
    onSuccess: ({ user }) => {
      // Viewer-specific data (e.g. your votes) must not leak between accounts.
      if (opts.resetCache !== false)
        queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'session' });
      queryClient.setQueryData(sessionKey, user);
    },
  });
}

export const useLogin = () => useSessionMutation<LoginInput>('/auth/login');
export const useRegister = () => useSessionMutation<RegisterInput>('/auth/register');
export const useVerifyEmail = () =>
  useSessionMutation<{ token: string }>('/auth/verify-email', { resetCache: false });
export const useResetPassword = () =>
  useSessionMutation<ResetPasswordInput>('/auth/reset-password');

export const useForgotPassword = () =>
  useMutation({
    mutationFn: (input: ForgotPasswordInput) => api.post<void>('/auth/forgot-password', input),
  });

export const useResendVerification = () =>
  useMutation({ mutationFn: () => api.post<void>('/auth/resend-verification') });

function useSignOut(path: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<void>(path),
    onSuccess: () => {
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'session' });
      queryClient.setQueryData(sessionKey, null);
    },
  });
}

export const useLogout = () => useSignOut('/auth/logout');
export const useLogoutAll = () => useSignOut('/auth/logout-all');
