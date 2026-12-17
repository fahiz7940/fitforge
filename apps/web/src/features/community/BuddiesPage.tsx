import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HeartHandshake, MapPin, Settings2 } from 'lucide-react';
import { GOAL_PHYSIQUES } from '@fitforge/shared';
import { api, apiError } from '@/lib/api';
import type { Author } from '@/lib/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Chip, Switch } from '@/components/ui/Controls';
import { Input, Textarea } from '@/components/ui/Field';
import { Ring } from '@/components/ui/Ring';
import { Sheet } from '@/components/ui/Sheet';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';
import { FollowButton } from '@/features/social/FollowButton';

const SCHEDULE = [
  { v: 'early_morning', l: '🌅 Early morning' },
  { v: 'morning', l: '☀️ Morning' },
  { v: 'afternoon', l: '🌤 Afternoon' },
  { v: 'evening', l: '🌆 Evening' },
  { v: 'night', l: '🌙 Night' },
];
const INTERESTS = ['powerlifting', 'bodybuilding', 'running', 'calisthenics', 'crossfit', 'yoga', 'cycling', 'hiit', 'swimming', 'boxing'];

interface Prefs {
  visible: boolean;
  city: string;
  schedule: string[];
  interests: string[];
  bio: string;
}
interface Match {
  user: Author & { goalPhysique?: string };
  score: number;
  reasons: string[];
  city: string;
  bio: string;
  interests: string[];
  viewerFollowing: 'active' | 'pending' | null;
}

export default function BuddiesPage() {
  const qc = useQueryClient();
  const prefs = useQuery({ queryKey: ['buddy-prefs'], queryFn: async () => (await api.get<{ prefs: Prefs | null }>('/buddies/prefs')).data.prefs });
  const matches = useQuery({ queryKey: ['buddy-matches'], queryFn: async () => (await api.get<{ items: Match[]; needsSetup?: boolean }>('/buddies/matches')).data });
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState<Prefs>({ visible: true, city: '', schedule: [], interests: [], bio: '' });
  useEffect(() => {
    if (prefs.data) setForm(prefs.data);
  }, [prefs.data]);
  const save = useMutation({
    mutationFn: () => api.put('/buddies/prefs', form),
    onSuccess: () => {
      toast.success('Buddy profile saved');
      setEdit(false);
      qc.invalidateQueries({ queryKey: ['buddy-prefs'] });
      qc.invalidateQueries({ queryKey: ['buddy-matches'] });
    },
    onError: (e) => toast.error('Couldn’t save', apiError(e).message),
  });
  const toggle = (k: 'schedule' | 'interests', v: string) => setForm((f) => ({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v].slice(0, 8) }));

  return (
    <div>
      <PageHeader eyebrow="Community" title="Workout buddy finder" subtitle="Get matched with people who share your goal, schedule and vibe." actions={<Button variant="secondary" leftIcon={<Settings2 className="h-4 w-4" />} onClick={() => setEdit(true)}>My buddy profile</Button>} />
      {matches.isLoading || prefs.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-48" />)}</div>
      ) : matches.error ? (
        <ErrorState error={matches.error} onRetry={() => matches.refetch()} />
      ) : matches.data?.needsSetup ? (
        <EmptyState icon={<HeartHandshake className="h-6 w-6" />} title="Turn on buddy matching" body="Tell us when you train and what you’re into. Only people who opt in can see each other." action={<Button onClick={() => setEdit(true)}>Set up my buddy profile</Button>} />
      ) : !matches.data?.items.length ? (
        <EmptyState icon={<HeartHandshake className="h-6 w-6" />} title="No matches yet" body="As more people opt in, matches will appear here. Add more interests or schedule slots to widen your net." action={<Button variant="secondary" onClick={() => setEdit(true)}>Edit preferences</Button>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {matches.data.items.map((m) => {
            const goal = GOAL_PHYSIQUES.find((g) => g.id === m.user.goalPhysique);
            return (
              <article key={m.user._id} className="card flex gap-4 p-5">
                <div className="flex flex-col items-center gap-2">
                  <Link to={`/app/u/${m.user.username}`}><Avatar src={m.user.avatarUrl} name={m.user.name} size="lg" /></Link>
                  <Ring value={m.score / 100} size={52} stroke={5}><span className="num text-xs font-bold">{m.score}%</span></Ring>
                </div>
                <div className="min-w-0 flex-1">
                  <Link to={`/app/u/${m.user.username}`} className="font-semibold hover:underline">{m.user.name}</Link>
                  <p className="text-xs text-muted">@{m.user.username}{goal ? ` · ${goal.label}` : ''}</p>
                  {m.city && <p className="mt-1 flex items-center gap-1 text-xs text-muted"><MapPin className="h-3 w-3" />{m.city}</p>}
                  {m.bio && <p className="mt-2 line-clamp-2 text-sm">{m.bio}</p>}
                  <div className="mt-2 flex flex-wrap gap-1">{m.reasons.map((r) => <span key={r} className="rounded-full bg-volt/10 px-2 py-0.5 text-2xs font-medium text-volt-ink">{r}</span>)}</div>
                  <div className="mt-3"><FollowButton userId={m.user._id} initial={m.viewerFollowing} size="sm" /></div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Sheet open={edit} onClose={() => setEdit(false)} title="My buddy profile" footer={<Button block loading={save.isPending} onClick={() => save.mutate()}>Save</Button>}>
        <div className="space-y-5">
          <Switch checked={form.visible} onChange={(v) => setForm({ ...form, visible: v })} label="Show me in buddy matches" description="Only people who also opt in can see you here." />
          <Input label="City (optional)" placeholder="Doha" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} maxLength={60} />
          <div>
            <p className="mb-2 text-sm font-medium">When do you train?</p>
            <div className="flex flex-wrap gap-2">{SCHEDULE.map((s) => <Chip key={s.v} active={form.schedule.includes(s.v)} onClick={() => toggle('schedule', s.v)}>{s.l}</Chip>)}</div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Interests</p>
            <div className="flex flex-wrap gap-2">{INTERESTS.map((s) => <Chip key={s} active={form.interests.includes(s)} onClick={() => toggle('interests', s)}>{s}</Chip>)}</div>
          </div>
          <Textarea label="Short intro" placeholder="Looking for a spotter for heavy bench days…" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} maxLength={200} />
        </div>
      </Sheet>
    </div>
  );
}
