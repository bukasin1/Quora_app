import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { questionSchema, type QuestionInput } from '@quorum/shared';
import type { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Markdown } from '@/components/ui/markdown';
import { ErrorState, LoadingState, PageHeader } from '@/components/ui/states';
import { applyServerErrors } from '@/lib/forms';
import { cn } from '@/lib/utils';
import { useUser } from '@/features/auth/api';
import { useCategories, useQuestion, useSaveQuestion } from './api';

type FormValues = z.input<typeof questionSchema>;

export function AskPage() {
  const { id } = useParams();
  const existing = useQuestion(id ?? '');
  if (!id) return <QuestionForm />;
  if (existing.isPending) return <LoadingState />;
  if (existing.isError) return <ErrorState message="Question not found." />;
  return (
    <QuestionForm
      id={id}
      authorId={existing.data.author.id}
      defaults={{
        title: existing.data.title,
        body: existing.data.body,
        categorySlug: existing.data.category.slug,
      }}
    />
  );
}

function QuestionForm({
  id,
  authorId,
  defaults,
}: {
  id?: string;
  authorId?: string;
  defaults?: QuestionInput;
}) {
  const user = useUser();
  const navigate = useNavigate();
  const categories = useCategories();
  const save = useSaveQuestion(id);
  const [preview, setPreview] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(questionSchema),
    defaultValues: defaults ?? { categorySlug: '' },
  });

  useEffect(() => {
    if (authorId && authorId !== user.id) navigate(`/questions/${id}`, { replace: true });
  }, [authorId, user.id, id, navigate]);

  const submit = (values: FormValues) =>
    save.mutate(questionSchema.parse(values), {
      onSuccess: (q) => {
        toast.success(id ? 'Question updated' : 'Question posted');
        navigate(`/questions/${q.id}`);
      },
      onError: (err) => applyServerErrors(err, setError),
    });

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={id ? 'Edit question' : 'Ask a question'}
        description="Be specific, and phrase your title as a question."
      />
      {!user.emailVerified && (
        <div role="alert" className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Confirm your email address before posting. Check your inbox for the link.
        </div>
      )}
      <Card>
        <CardContent className="py-6">
          <form onSubmit={handleSubmit(submit)} className="space-y-5" noValidate>
            <FormField
              label="Title"
              error={errors.title?.message}
              hint="e.g. How do I keep a React list in sync with the server?"
            >
              <Input {...register('title')} />
            </FormField>
            <FormField label="Category" error={errors.categorySlug?.message}>
              <Select {...register('categorySlug')}>
                <option value="" disabled>
                  Choose a category…
                </option>
                {categories.data?.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">
                  Details (optional, Markdown supported)
                </span>
                <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
                  {['Write', 'Preview'].map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setPreview(tab === 'Preview')}
                      className={cn(
                        'rounded-md px-2.5 py-1',
                        preview === (tab === 'Preview') && 'bg-white shadow-sm',
                      )}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>
              {preview ? (
                <div className="min-h-40 rounded-lg border border-slate-200 px-4 py-3">
                  <Markdown>{watch('body') || '*Nothing to preview*'}</Markdown>
                </div>
              ) : (
                <FormField
                  label="Details"
                  error={errors.body?.message}
                  className="[&>label]:sr-only"
                >
                  <Textarea rows={8} {...register('body')} />
                </FormField>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
                Cancel
              </Button>
              <Button type="submit" loading={save.isPending}>
                {id ? 'Save changes' : 'Post question'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
