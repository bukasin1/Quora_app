import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LoadingState } from '@/components/ui/states';
import { AuthLayout } from './AuthLayout';
import { useVerifyEmail } from './api';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const verify = useVerifyEmail();
  const started = useRef(false);

  useEffect(() => {
    // Tokens are single-use, so guard against StrictMode's double effect.
    if (started.current || !token) return;
    started.current = true;
    verify.mutate({ token });
  }, [token, verify]);

  if (verify.isSuccess) {
    return (
      <AuthLayout title="Email confirmed" subtitle="You can now ask and answer questions.">
        <CheckCircle2 className="mx-auto mb-6 size-12 text-emerald-500" aria-hidden />
        <Button asChild className="w-full">
          <Link to="/">Go to questions</Link>
        </Button>
      </AuthLayout>
    );
  }
  if (verify.isError || !token) {
    return (
      <AuthLayout
        title="Link not valid"
        subtitle="This confirmation link is invalid, used or has expired."
      >
        <XCircle className="mx-auto mb-6 size-12 text-rose-500" aria-hidden />
        <p className="text-sm text-slate-600">
          Sign in and use “Resend email” in the banner at the top of the page to get a new link.
        </p>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title="Confirming your email" subtitle="One moment…">
      <LoadingState label="Confirming…" />
    </AuthLayout>
  );
}
