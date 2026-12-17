import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { passwordSchema } from '@fitforge/shared';
import { api, apiError } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { PasswordInput } from '@/components/ui/Field';
import { toast } from '@/components/ui/Toast';
import { AuthLayout } from './AuthLayout';
import { PasswordStrength } from './PasswordStrength';

const schema = z.object({ password: passwordSchema, confirm: z.string() }).refine((v) => v.password === v.confirm, { message: 'Passwords don’t match', path: ['confirm'] });

export default function ResetPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const nav = useNavigate();
  const { register, handleSubmit, watch, formState: { errors } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), mode: 'onTouched' });
  const m = useMutation({
    mutationFn: (v: { password: string }) => api.post('/auth/reset-password', { token, password: v.password }),
    onSuccess: () => {
      toast.success('Password updated', 'Sign in with your new password.');
      nav('/login', { replace: true });
    },
  });
  if (!token)
    return (
      <AuthLayout title="Invalid link" subtitle="This reset link is missing its token." footer={<Link to="/forgot-password" className="font-semibold text-volt-ink">Request a new link</Link>}>
        <span />
      </AuthLayout>
    );
  return (
    <AuthLayout title="Choose a new password" subtitle="Make it strong. You’ll be signed out everywhere else." footer={<Link to="/login" className="font-semibold text-volt-ink">Back to sign in</Link>}>
      <form onSubmit={handleSubmit((v) => m.mutate(v))} className="space-y-4" noValidate>
        {m.error && <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{apiError(m.error).message}</p>}
        <div>
          <PasswordInput label="New password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
          <PasswordStrength value={watch('password') ?? ''} />
        </div>
        <PasswordInput label="Confirm password" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
        <Button type="submit" size="lg" block loading={m.isPending}>Update password</Button>
      </form>
    </AuthLayout>
  );
}
