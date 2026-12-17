import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, Plus, Shield, Trash2, Trophy } from 'lucide-react';
import { CHALLENGE_TYPES } from '@fitforge/shared';
import { api, apiError } from '@/lib/api';
import { cx, timeAgo } from '@/lib/format';
import type { Author, Challenge } from '@/lib/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Button, IconButton } from '@/components/ui/Button';
import { Segmented, Stat } from '@/components/ui/Controls';
import { Input, Select, Textarea } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';

interface Report {
  _id: string;
  targetType: string;
  targetId: string;
  reason: string;
  note: string;
  status: string;
  createdAt: string;
  reporter?: Author;
  target: { caption?: string; body?: string; username?: string; media?: { url: string }[] } | null;
}

const EMPTY = { title: '', description: '', type: 'reps', target: '100', unit: 'reps', xpReward: '100', emoji: '🔥', date: '' };

export default function AdminPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'challenges' | 'reports'>('challenges');
  const [filter, setFilter] = useState<'pool' | 'scheduled' | 'live' | 'ended'>('pool');
  const [form, setForm] = useState<typeof EMPTY | null>(null);
  const stats = useQuery({ queryKey: ['admin', 'stats'], queryFn: async () => (await api.get<Record<string, number>>('/admin/stats')).data });
  const challenges = useQuery({ queryKey: ['admin', 'challenges', filter], queryFn: async () => (await api.get<{ items: Challenge[] }>('/admin/challenges', { params: { status: filter } })).data.items, enabled: tab === 'challenges' });
  const reports = useQuery({ queryKey: ['admin', 'reports'], queryFn: async () => (await api.get<{ items: Report[] }>('/admin/reports')).data.items, enabled: tab === 'reports' });

  const create = useMutation({
    mutationFn: () => api.post('/admin/challenges', { ...form, target: Number(form!.target), xpReward: Number(form!.xpReward), date: form!.date || null }),
    onSuccess: () => {
      toast.success('Challenge saved');
      setForm(null);
      qc.invalidateQueries({ queryKey: ['admin', 'challenges'] });
    },
    onError: (e) => toast.error('Couldn’t save', apiError(e).message),
  });
  const remove = useMutation({ mutationFn: (id: string) => api.delete(`/admin/challenges/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'challenges'] }) });
  const resolve = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'dismiss' | 'hide' | 'delete' }) => api.post(`/admin/reports/${id}/resolve`, { action }),
    onSuccess: () => {
      toast.success('Report resolved');
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
  });

  return (
    <div>
      <PageHeader eyebrow="Admin" title={<span className="flex items-center gap-2"><Shield className="h-7 w-7 text-volt-ink" />Control room</span>} />
      <div className="card mb-5 grid grid-cols-2 gap-4 p-5 sm:grid-cols-5">
        {stats.isLoading ? <Skeleton className="col-span-full h-12" /> : [['Users', stats.data?.users], ['New (7d)', stats.data?.newUsers], ['Weekly active', stats.data?.weeklyActive], ['Posts', stats.data?.posts], ['Open reports', stats.data?.openReports]].map(([l, v]) => <Stat key={l as string} label={l as string} value={v ?? 0} />)}
      </div>
      <Segmented id="admintab" value={tab} onChange={setTab} className="mb-5" options={[{ value: 'challenges', label: 'Challenges' }, { value: 'reports', label: 'Reports' }]} />

      {tab === 'challenges' ? (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <Segmented id="cfilter" size="sm" value={filter} onChange={setFilter} options={[{ value: 'pool', label: 'Pool' }, { value: 'scheduled', label: 'Scheduled' }, { value: 'live', label: 'Live' }, { value: 'ended', label: 'Ended' }]} />
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm(EMPTY)}>Add challenge</Button>
          </div>
          {challenges.isLoading ? <Skeleton className="h-60" /> : !challenges.data?.length ? <EmptyState icon={<Trophy className="h-6 w-6" />} title={`No ${filter} challenges`} /> : (
            <ul className="card divide-y">
              {challenges.data.map((c) => (
                <li key={c._id} className="flex items-center gap-4 p-4">
                  <span className="text-2xl">{c.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{c.title}</p>
                    <p className="num text-xs text-muted">{c.target} {c.unit} · +{c.xpReward} XP{c.day ? ` · ${c.day}` : ''}{c.participants ? ` · ${c.participants} joined, ${c.completions} done` : ''}</p>
                  </div>
                  {c.status !== 'ended' && <IconButton label="Remove challenge" onClick={() => confirm('Remove this challenge?') && remove.mutate(c._id)}><Trash2 className="h-4 w-4 text-danger" /></IconButton>}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : reports.isLoading ? <Skeleton className="h-60" /> : !reports.data?.length ? (
        <EmptyState icon={<Flag className="h-6 w-6" />} title="Inbox zero" body="No open reports. The community is behaving. 🙌" />
      ) : (
        <ul className="space-y-3">
          {reports.data.map((r) => (
            <li key={r._id} className="card p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span className="rounded-full bg-danger/15 px-2 py-0.5 font-semibold capitalize text-danger">{r.reason}</span>
                <span className="capitalize">{r.targetType}</span> · reported by {r.reporter && <span className="inline-flex items-center gap-1"><Avatar src={r.reporter.avatarUrl} name={r.reporter.name} size="xs" />@{r.reporter.username}</span>} · {timeAgo(r.createdAt)}
              </div>
              <div className="mt-3 flex gap-3 rounded-lg bg-surface-2 p-3 text-sm">
                {r.target?.media?.[0] && <img src={r.target.media[0].url} alt="" className="h-16 w-16 rounded object-cover" />}
                <p className={cx(!r.target && 'italic text-muted')}>{r.target ? r.target.caption ?? r.target.body ?? `@${r.target.username}` : 'Content already removed'}</p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => resolve.mutate({ id: r._id, action: 'dismiss' })}>Dismiss</Button>
                {r.targetType === 'post' && <Button size="sm" variant="secondary" onClick={() => resolve.mutate({ id: r._id, action: 'hide' })}>Hide post</Button>}
                {r.targetType !== 'user' && <Button size="sm" variant="danger" onClick={() => resolve.mutate({ id: r._id, action: 'delete' })}>Remove content</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={Boolean(form)} onClose={() => setForm(null)} title="New challenge" footer={<Button block loading={create.isPending} onClick={() => create.mutate()}>Save challenge</Button>}>
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={60} />
            <Input label="Emoji" value={form.emoji} onChange={(e) => setForm({ ...form, emoji: e.target.value })} maxLength={4} />
            <div className="sm:col-span-2"><Textarea label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={300} /></div>
            <Select label="Type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} options={CHALLENGE_TYPES.map((t) => ({ value: t, label: t }))} />
            <Input label="Unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            <Input label="Target" type="number" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
            <Input label="XP reward" type="number" value={form.xpReward} onChange={(e) => setForm({ ...form, xpReward: e.target.value })} />
            <div className="sm:col-span-2"><Input label="Schedule for date (optional, UTC)" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} hint="Leave empty to add it to the random daily pool." /></div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
