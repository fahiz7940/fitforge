import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, XCircle } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/States';
import { AuthLayout } from './AuthLayout';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { status, patchUser } = useAuth();
  const ran = useRef(false);
  const m = useMutation({
    mutationFn: () => api.post('/auth/verify-email', { token }),
    onSuccess: () => patchUser({ emailVerified: true }),
  });
  useEffect(() => {
    if (!ran.current && token) {
      ran.current = true;
      m.mutate();
    }
  }, [token, m]);
  const target = status === 'authed' ? '/app' : '/login';
  return (
    <AuthLayout title="Email verification">
      <div className="card flex flex-col items-center p-8 text-center">
        {m.isPending || (!m.isSuccess && !m.isError && token) ? (
          <>
            <Spinner className="h-8 w-8" />
            <p className="mt-4 text-sm text-muted">Verifying your email…</p>
          </>
        ) : m.isSuccess ? (
          <>
            <CheckCircle2 className="h-12 w-12 text-success" />
            <p className="mt-4 font-semibold">You’re verified! 🎉</p>
            <p className="mt-1 text-sm text-muted">Posting, stories and challenges are unlocked.</p>
            <Link to={target} className="mt-6"><Button>Continue</Button></Link>
          </>
        ) : (
          <>
            <XCircle className="h-12 w-12 text-danger" />
            <p className="mt-4 font-semibold">Link didn’t work</p>
            <p className="mt-1 text-sm text-muted">{m.error ? apiError(m.error).message : 'The verification token is missing.'}</p>
            <Link to={target} className="mt-6"><Button variant="secondary">{status === 'authed' ? 'Back to app (resend from the banner)' : 'Sign in'}</Button></Link>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
