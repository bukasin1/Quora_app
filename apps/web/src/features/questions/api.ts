import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  Answer,
  Category,
  ListQuestionsQuery,
  Page,
  QuestionDetail,
  QuestionInput,
  QuestionSummary,
  VoteResult,
  VoteValue,
} from '@quorum/shared';
import { api, qs } from '@/lib/api';

export const questionKeys = {
  all: ['questions'] as const,
  list: (params: Partial<ListQuestionsQuery>) => ['questions', 'list', params] as const,
  detail: (id: string) => ['questions', 'detail', id] as const,
};

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get<{ items: Category[] }>('/categories')).items,
    staleTime: 5 * 60_000,
  });
}

export function useQuestions(params: Partial<ListQuestionsQuery>) {
  return useQuery({
    queryKey: questionKeys.list(params),
    queryFn: () => api.get<Page<QuestionSummary>>(`/questions${qs(params)}`),
    placeholderData: keepPreviousData,
  });
}

export function useQuestion(id: string) {
  return useQuery({
    queryKey: questionKeys.detail(id),
    queryFn: () => api.get<QuestionDetail>(`/questions/${id}`),
  });
}

export function useSaveQuestion(id?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: QuestionInput) =>
      id
        ? api.patch<QuestionSummary>(`/questions/${id}`, input)
        : api.post<QuestionSummary>('/questions', input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: questionKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
  });
}

export function useDeleteQuestion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete<void>(`/questions/${id}`),
    onSuccess: (_d, id) => {
      queryClient.removeQueries({ queryKey: questionKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: questionKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
  });
}

type VoteTarget = { kind: 'question' | 'answer'; id: string; questionId: string };

function patchVote<T extends { id: string; score: number; viewerVote: VoteValue }>(
  item: T,
  id: string,
  value: VoteValue,
): T {
  return item.id === id
    ? { ...item, score: item.score - item.viewerVote + value, viewerVote: value }
    : item;
}

/** Optimistic voting: the score updates instantly and rolls back if the request fails. */
export function useVote(target: VoteTarget) {
  const queryClient = useQueryClient();
  const detailKey = questionKeys.detail(target.questionId);
  return useMutation({
    mutationFn: (value: VoteValue) =>
      api.put<VoteResult>(
        `/${target.kind === 'question' ? 'questions' : 'answers'}/${target.id}/vote`,
        { value },
      ),
    onMutate: async (value) => {
      await queryClient.cancelQueries({ queryKey: detailKey });
      const previous = queryClient.getQueryData<QuestionDetail>(detailKey);
      queryClient.setQueryData<QuestionDetail>(
        detailKey,
        (q) =>
          q &&
          (target.kind === 'question'
            ? patchVote(q, target.id, value)
            : { ...q, answers: q.answers.map((a) => patchVote(a, target.id, value)) }),
      );
      return { previous };
    },
    onError: (_err, _value, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(detailKey, ctx.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['questions', 'list'] });
    },
  });
}

export function useAnswerMutations(questionId: string) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: questionKeys.all });
  return {
    create: useMutation({
      mutationFn: (body: string) => api.post<Answer>(`/questions/${questionId}/answers`, { body }),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: string; body: string }) =>
        api.patch<Answer>(`/answers/${id}`, { body }),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api.delete<void>(`/answers/${id}`),
      onSuccess: refresh,
    }),
    accept: useMutation({
      mutationFn: (answerId: string | null) =>
        api.put<{ acceptedAnswerId: string | null }>(`/questions/${questionId}/accepted-answer`, {
          answerId,
        }),
      onSuccess: refresh,
    }),
  };
}
