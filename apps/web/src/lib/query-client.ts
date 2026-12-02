import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

const SESSION_KEY = ['session'];

export function createQueryClient() {
  // A 401 while signed in means the session was revoked elsewhere (password reset or
  // "sign out everywhere"), so drop it and let the route guards send the user to sign in.
  const onError = (err: unknown) => {
    if (!(err instanceof ApiError) || err.status !== 401) return;
    if (!queryClient.getQueryData(SESSION_KEY)) return;
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== SESSION_KEY[0] });
    queryClient.setQueryData(SESSION_KEY, null);
  };
  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
      },
    },
  });
  return queryClient;
}
