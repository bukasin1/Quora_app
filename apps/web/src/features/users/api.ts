import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SessionUser, UpdateProfileInput, UserAnswer, UserProfile } from '@quorum/shared';
import { api } from '@/lib/api';
import { sessionKey } from '@/features/auth/api';

export const useProfile = (username: string) =>
  useQuery({
    queryKey: ['users', username],
    queryFn: () => api.get<UserProfile>(`/users/${username}`),
  });

export const useUserAnswers = (username: string, enabled: boolean) =>
  useQuery({
    queryKey: ['users', username, 'answers'],
    queryFn: async () =>
      (await api.get<{ items: UserAnswer[] }>(`/users/${username}/answers`)).items,
    enabled,
  });

function useUpdateSession<TInput>(fn: (input: TInput) => Promise<{ user: SessionUser }>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: ({ user }) => {
      queryClient.setQueryData(sessionKey, user);
      // Names and avatars appear on questions, answers and profiles.
      void queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'session' });
    },
  });
}

export const useUpdateProfile = () =>
  useUpdateSession((input: UpdateProfileInput) => api.patch<{ user: SessionUser }>('/me', input));

export const useUploadAvatar = () =>
  useUpdateSession((file: File) => {
    const form = new FormData();
    form.append('avatar', file);
    return api.put<{ user: SessionUser }>('/me/avatar', form);
  });

export const useRemoveAvatar = () =>
  useUpdateSession(() => api.delete<{ user: SessionUser }>('/me/avatar'));
