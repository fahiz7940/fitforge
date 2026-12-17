import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, Mail } from 'lucide-react';
import { loginSchema, type LoginInput } from '@fitforge/shared';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Me } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Input, PasswordInput } from '@/components/ui/Field';
import { AuthLayout, GoogleButton } from './AuthLayout';

const OAUTH_ERRORS: Record<string, string> = {
  google: 'Google sign-in failed. Please try again.',
  google_state: 'Google sign-in expired. Please try again.',
  google_unverified: 'Your Google email isn’t verified.',
  google_disabled: 'Google sign-in isn’t configured on this server.',
};

export default function LoginPage() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const setSession = useAuth((s) => s.setSession);
  const { register, handleSubmit, formState: { errors } } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), mode: 'onTouched' });
  const login = useMutation({
    mutationFn: async (v: LoginInput) => (await api.post<{ accessToken: string; user: Me }>('/auth/login', v)).data,
    onSuccess: ({ accessToken, user }) => {
      setSession(accessToken, user);
      const next = params.get('next');
      nav(!user.onboardingCompleted ? '/onboarding' : next && next.startsWith('/app') ? next : '/app', { replace: true });
    },
  });
  const oauthErr = params.get('error');
  const err = login.error ? apiError(login.error).message : oauthErr ? OAUTH_ERRORS[oauthErr] ?? 'Sign-in failed.' : null;

  return (
    <AuthLayout title="Welcome back" subtitle="Your streak missed you. Let’s get after it." footer={<>New here? <Link to="/register" className="font-semibold text-volt-ink hover:underline">Create an account</Link></>}>
      <GoogleButton />
      <form onSubmit={handleSubmit((v) => login.mutate(v))} className="space-y-4" noValidate>
        {err && (
          <div role="alert" className="flex items-start gap-2 rounded-lg bg-danger/10 p-3 text-sm text-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {err}
          </div>
        )}
        <Input label="Email" type="email" autoComplete="email" placeholder="you@example.com" left={<Mail className="h-4 w-4" />} error={errors.email?.message} {...register('email')} />
        <div>
          <PasswordInput label="Password" autoComplete="current-password" placeholder="••••••••" error={errors.password?.message} {...register('password')} />
          <div className="mt-2 text-right">
            <Link to="/forgot-password" className="text-sm text-muted hover:text-ink">Forgot password?</Link>
          </div>
        </div>
        <Button type="submit" size="lg" block loading={login.isPending}>Sign in</Button>
      </form>
    </AuthLayout>
  );
}
