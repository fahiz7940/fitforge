import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, AtSign, Mail, User } from 'lucide-react';
import { registerSchema, type RegisterInput } from '@fitforge/shared';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Me } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Input, PasswordInput } from '@/components/ui/Field';
import { toast } from '@/components/ui/Toast';
import { AuthLayout, GoogleButton } from './AuthLayout';
import { PasswordStrength } from './PasswordStrength';

export default function RegisterPage() {
  const nav = useNavigate();
  const setSession = useAuth((s) => s.setSession);
  const { register, handleSubmit, watch, setError, formState: { errors } } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: { acceptTerms: false as unknown as true },
  });
  const pw = watch('password') ?? '';
  const signup = useMutation({
    mutationFn: async (v: RegisterInput) => (await api.post<{ accessToken: string; user: Me; devVerifyUrl?: string }>('/auth/register', v)).data,
    onSuccess: ({ accessToken, user }) => {
      setSession(accessToken, user);
      toast.success('Account created', 'We sent a verification link to your email.');
      nav('/onboarding', { replace: true });
    },
    onError: (e) => {
      const a = apiError(e);
      if (a.status === 409) setError(a.message.toLowerCase().includes('username') ? 'username' : 'email', { message: a.message });
    },
  });
  const err = signup.error ? apiError(signup.error) : null;

  return (
    <AuthLayout title="Create your account" subtitle="Your personalised plan is about 60 seconds away." footer={<>Already training with us? <Link to="/login" className="font-semibold text-volt-ink hover:underline">Sign in</Link></>}>
      <GoogleButton label="Sign up with Google" />
      <form onSubmit={handleSubmit((v) => signup.mutate(v))} className="space-y-4" noValidate>
        {err && err.status !== 409 && (
          <div role="alert" className="flex items-start gap-2 rounded-lg bg-danger/10 p-3 text-sm text-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {err.message}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" autoComplete="name" placeholder="Alex Carter" left={<User className="h-4 w-4" />} error={errors.name?.message} {...register('name')} />
          <Input label="Username" autoComplete="username" placeholder="alex.lifts" left={<AtSign className="h-4 w-4" />} error={errors.username?.message} {...register('username')} />
        </div>
        <Input label="Email" type="email" autoComplete="email" placeholder="you@example.com" left={<Mail className="h-4 w-4" />} error={errors.email?.message} {...register('email')} />
        <div>
          <PasswordInput label="Password" autoComplete="new-password" placeholder="8+ chars, upper, lower & a number" error={errors.password?.message} {...register('password')} />
          <PasswordStrength value={pw} />
        </div>
        <label className="flex items-start gap-3 text-sm text-muted">
          <input type="checkbox" className="mt-0.5 h-4 w-4 rounded accent-[rgb(var(--volt))]" {...register('acceptTerms')} />
          <span>I agree to the Terms and Privacy Policy, and I understand FitForge isn’t medical advice.</span>
        </label>
        {errors.acceptTerms && <p className="text-xs text-danger">{errors.acceptTerms.message}</p>}
        <Button type="submit" size="lg" block loading={signup.isPending}>Create account</Button>
      </form>
    </AuthLayout>
  );
}
