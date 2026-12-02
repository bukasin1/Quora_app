import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router';
import { registerSchema, type RegisterInput } from '@quorum/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/form-field';
import { applyServerErrors } from '@/lib/forms';
import { AuthLayout } from './AuthLayout';
import { useRegister } from './api';

export function RegisterPage() {
  const navigate = useNavigate();
  const registerUser = useRegister();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

  const submit = (values: RegisterInput) =>
    registerUser.mutate(values, {
      onSuccess: () => navigate('/'),
      onError: (err) => applyServerErrors(err, setError),
    });

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join the community and share what you know."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-700 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <FormField label="Name" error={errors.name?.message}>
          <Input autoComplete="name" {...register('name')} />
        </FormField>
        <FormField
          label="Username"
          error={errors.username?.message}
          hint="Lowercase letters, numbers and underscores"
        >
          <Input autoComplete="username" {...register('username')} />
        </FormField>
        <FormField label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...register('email')} />
        </FormField>
        <FormField
          label="Password"
          error={errors.password?.message}
          hint="At least 8 characters, with a letter and a number"
        >
          <Input type="password" autoComplete="new-password" {...register('password')} />
        </FormField>
        <Button type="submit" className="w-full" loading={registerUser.isPending}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
