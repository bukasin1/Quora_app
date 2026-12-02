import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router';
import { loginSchema, type LoginInput } from '@quorum/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/form-field';
import { ApiError } from '@/lib/api';
import { AuthLayout } from './AuthLayout';
import { useLogin } from './api';

const DEMO_ACCOUNT = { email: 'demo@quorum.dev', password: 'Password123' };

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  const submit = (input: LoginInput) =>
    login.mutate(input, {
      onSuccess: () => navigate((location.state as { from?: string })?.from ?? '/'),
    });

  const serverError =
    login.error instanceof ApiError
      ? login.error.message
      : login.error
        ? 'Something went wrong'
        : null;

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to ask questions, answer and vote."
      footer={
        <>
          New to Quorum?{' '}
          <Link to="/register" className="font-medium text-brand-700 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        {serverError && (
          <div role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {serverError}
          </div>
        )}
        <FormField label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...register('email')} />
        </FormField>
        <FormField label="Password" error={errors.password?.message}>
          <Input type="password" autoComplete="current-password" {...register('password')} />
        </FormField>
        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-sm font-medium text-brand-700 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="w-full" loading={login.isPending}>
          Sign in
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          disabled={login.isPending}
          onClick={() => submit(DEMO_ACCOUNT)}
        >
          Continue with the demo account
        </Button>
      </form>
    </AuthLayout>
  );
}
