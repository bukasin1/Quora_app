import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { password } from '@quorum/shared';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/form-field';
import { ApiError } from '@/lib/api';
import { AuthLayout } from './AuthLayout';
import { useResetPassword } from './api';

const formSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    message: 'Passwords do not match',
    path: ['confirm'],
  });
type FormValues = z.infer<typeof formSchema>;

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const reset = useResetPassword();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(formSchema) });

  const submit = (v: FormValues) =>
    reset.mutate(
      { token, password: v.password },
      {
        onSuccess: () => {
          toast.success('Password updated. Other devices have been signed out.');
          navigate('/');
        },
      },
    );

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="You'll be signed in on this device and signed out everywhere else."
      footer={
        <Link to="/forgot-password" className="font-medium text-brand-700 hover:underline">
          Request a new link
        </Link>
      }
    >
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        {reset.error && (
          <div role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {reset.error instanceof ApiError ? reset.error.message : 'Something went wrong'}
          </div>
        )}
        <FormField label="New password" error={errors.password?.message}>
          <Input type="password" autoComplete="new-password" {...register('password')} />
        </FormField>
        <FormField label="Confirm password" error={errors.confirm?.message}>
          <Input type="password" autoComplete="new-password" {...register('confirm')} />
        </FormField>
        <Button type="submit" className="w-full" loading={reset.isPending}>
          Update password
        </Button>
      </form>
    </AuthLayout>
  );
}
