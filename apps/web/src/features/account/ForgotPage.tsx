import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, MailCheck, Mail } from 'lucide-react';
import { forgotSchema } from '@fitforge/shared';
import { api, apiError } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { AuthLayout } from './AuthLayout';

export default function ForgotPage() {
  const [sent, setSent] = useState<{ email: string; devUrl?: string } | null>(null);
  const { register, handleSubmit, formState: { errors } } = useForm<{ email: string }>({ resolver: zodResolver(forgotSchema) });
  const m = useMutation({
    mutationFn: async (v: { email: string }) => (await api.post<{ devResetUrl?: string }>('/auth/forgot-password', v)).data,
    onSuccess: (d, v) => setSent({ email: v.email, devUrl: d.devResetUrl }),
  });
  return (
    <AuthLayout title={sent ? 'Check your inbox' : 'Reset your password'} subtitle={sent ? undefined : 'Enter your email and we’ll send you a secure reset link.'} footer={<Link to="/login" className="inline-flex items-center gap-1 font-semibold text-volt-ink hover:underline"><ArrowLeft className="h-4 w-4" /> Back to sign in</Link>}>
      {sent ? (
        <div className="card p-6 text-center">
          <MailCheck className="mx-auto h-10 w-10 text-volt-ink" />
          <p className="mt-4 text-sm">If an account exists for <strong>{sent.email}</strong>, a reset link is on its way. It expires in 1 hour.</p>
          {sent.devUrl && (
            <a href={sent.devUrl} className="mt-4 block break-all rounded-lg bg-surface-2 p-3 text-xs text-cyan underline">Dev mode: open reset link</a>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit((v) => m.mutate(v))} className="space-y-4" noValidate>
          {m.error && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{apiError(m.error).message}</p>}
          <Input label="Email" type="email" autoComplete="email" left={<Mail className="h-4 w-4" />} placeholder="you@example.com" error={errors.email?.message} {...register('email')} />
          <Button type="submit" size="lg" block loading={m.isPending}>Send reset link</Button>
        </form>
      )}
    </AuthLayout>
  );
}
