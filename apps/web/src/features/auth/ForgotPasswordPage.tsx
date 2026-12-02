import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router';
import { MailCheck } from 'lucide-react';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@quorum/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/form-field';
import { applyServerErrors } from '@/lib/forms';
import { AuthLayout } from './AuthLayout';
import { useForgotPassword } from './api';

export function ForgotPasswordPage() {
  const forgot = useForgotPassword();
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema) });

  const footer = (
    <Link to="/login" className="font-medium text-brand-700 hover:underline">
      Back to sign in
    </Link>
  );

  if (forgot.isSuccess) {
    return (
      <AuthLayout
        title="Check your email"
        subtitle={`If ${getValues('email')} has an account, we sent a reset link.`}
        footer={footer}
      >
        <MailCheck className="mx-auto size-12 text-brand-600" aria-hidden />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We'll email you a link to choose a new one."
      footer={footer}
    >
      <form
        onSubmit={handleSubmit((v) =>
          forgot.mutate(v, { onError: (e) => applyServerErrors(e, setError) }),
        )}
        className="space-y-4"
        noValidate
      >
        <FormField label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...register('email')} />
        </FormField>
        <Button type="submit" className="w-full" loading={forgot.isPending}>
          Send reset link
        </Button>
      </form>
    </AuthLayout>
  );
}
