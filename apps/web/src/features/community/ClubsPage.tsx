import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Users, UsersRound } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useDebounced } from '@/lib/hooks';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';

export interface Club {
  _id: string;
  name: string;
  slug: string;
  description: string;
  emoji: string;
  tags: string[];
  memberCount: number;
  myRole: string | null;
}

const EMOJIS = ['💪', '🌅', '🏋️', '🏃', '🧘', '🔥', '🦾', '⚡', '🥗', '🚴'];

export default function ClubsPage() {
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 300);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', tags: '', emoji: '💪' });
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['clubs', dq], queryFn: async () => (await api.get<{ items: Club[] }>('/clubs', { params: { q: dq || undefined } })).data.items });
  const join = useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => (on ? api.post(`/clubs/${id}/join`) : api.delete(`/clubs/${id}/join`)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clubs'] }),
    onError: (e) => toast.error('Couldn’t update', apiError(e).message),
  });
  const create = useMutation({
    mutationFn: async () => (await api.post<Club>('/clubs', { ...form, tags: form.tags.split(',').map((t) => t.trim()).filter((t) => t.length >= 2).slice(0, 5) })).data,
    onSuccess: (c) => {
      toast.success('Club created 🎉');
      setCreating(false);
      nav(`/app/clubs/${c.slug}`);
    },
    onError: (e) => toast.error('Couldn’t create club', apiError(e).message),
  });

  const mine = (data ?? []).filter((c) => c.myRole);
  const others = (data ?? []).filter((c) => !c.myRole);

  return (
    <div>
      <PageHeader eyebrow="Community" title="Clubs" subtitle="Train with your tribe. Every club runs a weekly XP race." actions={<Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>New club</Button>} />
      <Input placeholder="Search clubs or tags" value={q} onChange={(e) => setQ(e.target.value)} left={<Search className="h-4 w-4" />} aria-label="Search clubs" />
      {isLoading ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40" />)}</div>
      ) : error ? (
        <ErrorState className="mt-5" error={error} onRetry={refetch} />
      ) : !data?.length ? (
        <EmptyState className="mt-5" icon={<UsersRound className="h-6 w-6" />} title={dq ? 'No clubs match' : 'No clubs yet'} body="Start one for your gym, your crew or your 5AM squad." action={<Button onClick={() => setCreating(true)}>Create a club</Button>} />
      ) : (
        <>
          {[['Your clubs', mine], ['Discover', others]].map(([label, list]) =>
            (list as Club[]).length ? (
              <section key={label as string} className="mt-6">
                <h2 className="mb-3 text-lg font-semibold">{label as string}</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(list as Club[]).map((c) => (
                    <article key={c._id} className="card flex flex-col p-5 transition-transform hover:-translate-y-0.5">
                      <Link to={`/app/clubs/${c.slug}`} className="flex items-center gap-3">
                        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-2 text-2xl">{c.emoji}</span>
                        <div className="min-w-0">
                          <h3 className="truncate font-semibold">{c.name}</h3>
                          <p className="flex items-center gap-1 text-xs text-muted"><Users className="h-3 w-3" />{c.memberCount} members</p>
                        </div>
                      </Link>
                      <p className="mt-3 line-clamp-2 text-sm text-muted">{c.description}</p>
                      <div className="mt-3 flex flex-wrap gap-1">{c.tags.map((t) => <span key={t} className="rounded-full bg-surface-2 px-2 py-0.5 text-2xs">#{t}</span>)}</div>
                      <div className="mt-auto pt-4">
                        {c.myRole === 'owner' ? <Link to={`/app/clubs/${c.slug}`}><Button size="sm" variant="secondary" block>Open · Owner</Button></Link> : (
                          <Button size="sm" block variant={c.myRole ? 'secondary' : 'primary'} onClick={() => join.mutate({ id: c._id, on: !c.myRole })}>{c.myRole ? 'Joined ✓' : 'Join club'}</Button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ) : null,
          )}
        </>
      )}
      <Sheet open={creating} onClose={() => setCreating(false)} title="Create a club" footer={<Button block loading={create.isPending} disabled={form.name.length < 3 || form.description.length < 10} onClick={() => create.mutate()}>Create club</Button>}>
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium">Icon</p>
            <div className="flex flex-wrap gap-2">{EMOJIS.map((e) => <button key={e} onClick={() => setForm({ ...form, emoji: e })} aria-pressed={form.emoji === e} className={`h-11 w-11 rounded-lg text-xl ${form.emoji === e ? 'bg-volt/20 ring-2 ring-volt' : 'bg-surface-2'}`}>{e}</button>)}</div>
          </div>
          <Input label="Name" placeholder="5AM Club" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={40} />
          <Textarea label="Description" placeholder="Early birds who train before sunrise." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={300} hint="At least 10 characters." />
          <Input label="Tags (comma separated)" placeholder="morning, powerlifting" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
        </div>
      </Sheet>
    </div>
  );
}
