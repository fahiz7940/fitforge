import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, Download, KeyRound, Lock, Palette, ShieldOff, Trash2, User } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useTheme, type ThemePref } from '@/lib/theme';
import { uploadMedia, validateFile } from '@/lib/upload';
import type { Author, Me } from '@/lib/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Segmented, Switch } from '@/components/ui/Controls';
import { Input, PasswordInput, Textarea } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { toast } from '@/components/ui/Toast';
import { PasswordStrength } from './PasswordStrength';

function Section({ icon: Icon, title, children }: { icon: typeof User; title: string; children: React.ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold"><Icon className="h-5 w-5 text-volt-ink" />{title}</h2>
      {children}
    </section>
  );
}

export default function SettingsPage() {
  const { user, setUser, clear } = useAuth();
  const me = user!;
  const nav = useNavigate();
  const qc = useQueryClient();
  const theme = useTheme();
  const [profile, setProfile] = useState({ name: me.name, username: me.username, bio: me.bio });
  const [pw, setPw] = useState({ current: '', password: '' });
  const [deleting, setDeleting] = useState(false);
  const [confirmDel, setConfirmDel] = useState('');

  const patch = useMutation({
    mutationFn: async (body: Record<string, unknown>) => (await api.patch<Me>('/users/me', body)).data,
    onSuccess: (u) => {
      setUser(u);
      qc.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (e) => toast.error('Couldn’t save', apiError(e).message),
  });
  const avatar = useMutation({
    mutationFn: async (f: File) => {
      const m = await uploadMedia(f, 'avatars');
      return (await api.patch<Me>('/users/me', { avatarUrl: m.url })).data;
    },
    onSuccess: (u) => {
      setUser(u);
      toast.success('Avatar updated');
    },
    onError: (e) => toast.error('Upload failed', apiError(e).message),
  });
  const changePw = useMutation({
    mutationFn: () => api.post('/auth/change-password', pw),
    onSuccess: () => {
      setPw({ current: '', password: '' });
      toast.success('Password updated');
    },
    onError: (e) => toast.error('Couldn’t change password', apiError(e).message),
  });
  const blocked = useQuery({ queryKey: ['blocked'], queryFn: async () => (await api.get<{ items: { kind: string; user: Author }[] }>('/users/me/blocked')).data.items });
  const unblock = useMutation({
    mutationFn: ({ id, kind }: { id: string; kind: string }) => api.delete(`/users/${id}/${kind}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['blocked'] }),
  });
  const exportData = useMutation({
    mutationFn: async () => {
      const r = await api.get('/privacy/export', { responseType: 'blob' });
      const url = URL.createObjectURL(r.data as Blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fitforge-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    },
    onSuccess: () => toast.success('Your data export is downloading'),
    onError: (e) => toast.error('Export failed', apiError(e).message),
  });
  const del = useMutation({
    mutationFn: () => api.post('/privacy/delete-account', me.hasPassword ? { password: confirmDel } : { confirmUsername: confirmDel }),
    onSuccess: () => {
      clear();
      qc.clear();
      toast.success('Account deleted', 'All your data has been removed.');
      nav('/', { replace: true });
    },
    onError: (e) => toast.error('Couldn’t delete account', apiError(e).message),
  });

  const setTheme = (t: ThemePref) => {
    theme.set(t);
    patch.mutate({ settings: { theme: t } });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader eyebrow="Account" title="Settings" />

      <Section icon={User} title="Profile">
        <div className="mb-5 flex items-center gap-4">
          <Avatar src={me.avatarUrl} name={me.name} size="xl" />
          <label className="cursor-pointer">
            <span className="inline-flex h-10 items-center gap-2 rounded-lg bg-surface-2 px-4 text-sm font-semibold hairline hover:bg-surface-3">
              <Camera className="h-4 w-4" /> {avatar.isPending ? 'Uploading…' : 'Change photo'}
            </span>
            <input type="file" accept="image/*" className="sr-only" disabled={avatar.isPending} onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              const err = validateFile(f, false);
              if (err) return toast.error(err);
              avatar.mutate(f);
            }} />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} maxLength={50} />
          <Input label="Username" value={profile.username} onChange={(e) => setProfile({ ...profile, username: e.target.value })} maxLength={24} />
          <div className="sm:col-span-2"><Textarea label="Bio" value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} maxLength={160} hint={`${profile.bio.length}/160`} /></div>
        </div>
        <Button className="mt-4" loading={patch.isPending} onClick={() => patch.mutate(profile, { onSuccess: () => toast.success('Profile saved') })}>Save profile</Button>
      </Section>

      <Section icon={Lock} title="Privacy">
        <Switch checked={me.isPrivate} onChange={(v) => patch.mutate({ isPrivate: v }, { onSuccess: () => toast.success(v ? 'Your account is now private' : 'Your account is now public') })} label="Private account" description="Only approved followers can see your posts, followers and badges." />
        <Switch checked={me.settings.weeklyRecap} onChange={(v) => patch.mutate({ settings: { weeklyRecap: v } })} label="Weekly recap" description="A Monday summary of your week in-app and by email." />
      </Section>

      <Section icon={Palette} title="Preferences">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium">Theme</span>
            <Segmented id="theme" size="sm" value={theme.pref} onChange={setTheme} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'system', label: 'System' }]} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium">Units</span>
            <Segmented id="units" size="sm" value={me.settings.units} onChange={(u) => patch.mutate({ settings: { units: u } })} options={[{ value: 'metric', label: 'kg / cm' }, { value: 'imperial', label: 'lb / ft' }]} />
          </div>
        </div>
      </Section>

      <Section icon={KeyRound} title="Security">
        <div className="grid gap-4 sm:grid-cols-2">
          {me.hasPassword && <PasswordInput label="Current password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />}
          <div>
            <PasswordInput label={me.hasPassword ? 'New password' : 'Set a password'} autoComplete="new-password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} />
            <PasswordStrength value={pw.password} />
          </div>
        </div>
        <Button className="mt-4" variant="secondary" loading={changePw.isPending} disabled={pw.password.length < 8} onClick={() => changePw.mutate()}>Update password</Button>
      </Section>

      <Section icon={ShieldOff} title="Blocked & muted">
        {!blocked.data?.length ? <p className="text-sm text-muted">You haven’t blocked or muted anyone.</p> : (
          <ul className="divide-y">
            {blocked.data.map((b) => (
              <li key={`${b.user._id}-${b.kind}`} className="flex items-center gap-3 py-3">
                <Avatar src={b.user.avatarUrl} name={b.user.name} size="sm" />
                <span className="flex-1 text-sm">@{b.user.username} <span className="text-xs text-muted">· {b.kind === 'block' ? 'blocked' : 'muted'}</span></span>
                <Button size="sm" variant="ghost" onClick={() => unblock.mutate({ id: b.user._id, kind: b.kind })}>Undo</Button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section icon={Download} title="Your data">
        <p className="mb-4 text-sm text-muted">Download everything we store about you, or permanently delete your account. GDPR-friendly, no questions asked.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" leftIcon={<Download className="h-4 w-4" />} loading={exportData.isPending} onClick={() => exportData.mutate()}>Export my data</Button>
          <Button variant="danger" leftIcon={<Trash2 className="h-4 w-4" />} onClick={() => setDeleting(true)}>Delete account</Button>
        </div>
      </Section>

      <Sheet open={deleting} onClose={() => setDeleting(false)} title="Delete your account?" size="sm" footer={<Button variant="danger" block loading={del.isPending} disabled={!confirmDel} onClick={() => del.mutate()}>Permanently delete</Button>}>
        <p className="text-sm text-muted">This removes your profile, posts, comments, workouts, plans and progress. <strong className="text-danger">It can’t be undone.</strong></p>
        <div className="mt-4">
          {me.hasPassword ? (
            <PasswordInput label="Enter your password to confirm" value={confirmDel} onChange={(e) => setConfirmDel(e.target.value)} autoComplete="current-password" />
          ) : (
            <Input label={`Type your username (${me.username}) to confirm`} value={confirmDel} onChange={(e) => setConfirmDel(e.target.value)} />
          )}
        </div>
      </Sheet>
    </div>
  );
}
