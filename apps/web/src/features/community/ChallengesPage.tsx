import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, ChevronLeft, ChevronRight, Crown, Flame, Plus, Trophy, Users, Zap } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cx } from '@/lib/format';
import { handleXp, useChallengeProgress, useTodayChallenge } from '@/lib/queries';
import { getSocket } from '@/lib/socket';
import type { LeaderRow } from '@/lib/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Controls';
import { CountUp } from '@/components/ui/CountUp';
import { Ring } from '@/components/ui/Ring';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';
import { Composer } from '@/features/social/Composer';
import { Countdown } from './Countdown';

function Leaderboard({ challengeId, target }: { challengeId: string; target: number }) {
  const me = useAuth((s) => s.user)!;
  const [scope, setScope] = useState<'global' | 'friends'>('global');
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['challenge', 'lb', challengeId, scope],
    queryFn: async () => (await api.get<{ items: LeaderRow[]; myRank: number | null; nextOffset: number | null }>(`/challenges/${challengeId}/leaderboard`, { params: { scope, limit: 50 } })).data,
  });
  // Live updates from the server whenever anyone logs progress.
  useEffect(() => {
    const s = getSocket();
    s?.emit('join', `challenge:${challengeId}`);
    const on = () => qc.invalidateQueries({ queryKey: ['challenge', 'lb', challengeId] });
    s?.on('leaderboard:update', on);
    return () => {
      s?.off('leaderboard:update', on);
      s?.emit('leave', `challenge:${challengeId}`);
    };
  }, [challengeId, qc]);

  return (
    <section className="card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" /></span>Live leaderboard</h2>
        <Segmented id="lbscope" size="sm" value={scope} onChange={setScope} options={[{ value: 'global', label: 'Global' }, { value: 'friends', label: 'Friends' }]} />
      </div>
      {isLoading ? <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div> : !data?.items.length ? (
        <p className="py-8 text-center text-sm text-muted">{scope === 'friends' ? 'None of the people you follow have logged progress yet.' : 'No one has logged progress yet. Be first!'}</p>
      ) : (
        <ol className="space-y-1.5">
          {data.items.map((r) => {
            const mine = r.user._id === me.id;
            return (
              <motion.li layout key={r.user._id} className={cx('flex items-center gap-1.5 sm:gap-3 rounded-xl p-2.5', mine ? 'bg-volt/10 ring-1 ring-volt/40' : 'hover:bg-surface-2')}>
                <span className={cx('num flex w-7 justify-center text-sm font-bold', r.rank <= 3 ? 'text-warning' : 'text-muted')}>{r.rank === 1 ? <Crown className="h-5 w-5" /> : r.rank}</span>
                <Avatar src={r.user.avatarUrl} name={r.user.name} size="sm" />
                <Link to={`/app/u/${r.user.username}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:underline">{mine ? 'You' : r.user.name}</Link>
                <div className="hidden w-24 sm:block"><div className="h-1.5 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-volt" style={{ width: `${Math.min(100, ((r.progress ?? 0) / target) * 100)}%` }} /></div></div>
                <span className="num w-14 text-right text-sm font-semibold">{r.progress}</span>
                {r.completedAt && <span title="Completed">✅</span>}
              </motion.li>
            );
          })}
        </ol>
      )}
      {data?.myRank && <p className="mt-4 text-center text-sm text-muted">You’re ranked <strong className="num text-volt-ink">#{data.myRank}</strong></p>}
    </section>
  );
}

interface HistoryItem {
  _id: string;
  title: string;
  emoji: string;
  day: string;
  target: number;
  unit: string;
  participants: number;
  completions: number;
  entry: { progress: number; completedAt?: string } | null;
}

function HistoryCalendar() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const { data, isLoading } = useQuery({ queryKey: ['challenge', 'history', month], queryFn: async () => (await api.get<{ items: HistoryItem[]; completedTotal: number }>('/challenges/history', { params: { month } })).data });
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  const byDay = useMemo(() => new Map((data?.items ?? []).map((c) => [c.day, c])), [data]);
  const shift = (n: number) => {
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    setMonth(d.toISOString().slice(0, 7));
  };
  const today = new Date().toISOString().slice(0, 10);
  return (
    <section className="card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between">
        <h2 className="text-lg font-semibold">History</h2>
        <div className="flex items-center gap-1">
          <button aria-label="Previous month" onClick={() => shift(-1)} className="rounded-full p-2 hover:bg-surface-2"><ChevronLeft className="h-4 w-4" /></button>
          <span className="w-28 text-center text-sm font-medium">{first.toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })}</span>
          <button aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => shift(1)} className="rounded-full p-2 hover:bg-surface-2 disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1.5 text-center text-2xs text-muted">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}</div>
      {isLoading ? <Skeleton className="mt-2 h-48" /> : (
        <div className="mt-1.5 grid grid-cols-7 gap-1.5">
          {Array.from({ length: offset }, (_, i) => <span key={`e${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const key = `${month}-${String(i + 1).padStart(2, '0')}`;
            const c = byDay.get(key);
            const done = Boolean(c?.entry?.completedAt);
            const tried = Boolean(c?.entry && !done);
            return (
              <div key={key} title={c ? `${c.title}${done ? ' ✓ completed' : tried ? ` · ${c.entry!.progress}/${c.target}` : ''}` : undefined} className={cx('relative flex aspect-square flex-col items-center justify-center rounded-lg text-xs', done ? 'bg-volt text-volt-fg font-bold' : tried ? 'bg-volt/15 text-volt-ink' : c ? 'bg-surface-2' : 'text-muted/50', key === today && 'ring-2 ring-cyan')}>
                <span className="num">{i + 1}</span>
                {c && <span className="text-[10px] leading-none">{c.emoji}</span>}
              </div>
            );
          })}
        </div>
      )}
      <p className="mt-4 text-sm text-muted">All-time completed: <strong className="num text-ink">{data?.completedTotal ?? 0}</strong></p>
    </section>
  );
}

function WeeklyXpBoard() {
  const [scope, setScope] = useState<'global' | 'friends'>('global');
  const { data } = useQuery({ queryKey: ['xp-board', scope], queryFn: async () => (await api.get<{ items: LeaderRow[] }>('/gamification/leaderboard', { params: { scope } })).data.items });
  return (
    <section className="card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Zap className="h-5 w-5 text-volt-ink" /> Weekly XP</h2>
        <Segmented id="xpscope" size="sm" value={scope} onChange={setScope} options={[{ value: 'global', label: 'Global' }, { value: 'friends', label: 'Friends' }]} />
      </div>
      <ol className="space-y-2">
        {(data ?? []).slice(0, 10).map((r) => (
          <li key={r.user._id} className="flex items-center gap-3 text-sm">
            <span className="num w-5 text-center font-bold text-muted">{r.rank}</span>
            <Avatar src={r.user.avatarUrl} name={r.user.name} size="xs" />
            <Link to={`/app/u/${r.user.username}`} className="flex-1 truncate hover:underline">{r.user.name}</Link>
            <span className="num font-semibold text-volt-ink">{r.xp}</span>
          </li>
        ))}
        {!data?.length && <p className="text-sm text-muted">No XP earned this week yet.</p>}
      </ol>
    </section>
  );
}

export default function ChallengesPage() {
  const { data, isLoading, error, refetch } = useTodayChallenge();
  const progress = useChallengeProgress();
  const [amount, setAmount] = useState('');
  const [proof, setProof] = useState(false);
  const qc = useQueryClient();
  const join = useMutation({
    mutationFn: (id: string) => api.post(`/challenges/${id}/join`),
    onSuccess: () => {
      handleXp({ gained: 5, xp: 0, level: 0, leveledUp: false, newBadges: [] });
      qc.invalidateQueries({ queryKey: ['challenge'] });
      toast.success('You’re in! Let’s go 🔥');
    },
    onError: (e) => toast.error('Couldn’t join', apiError(e).message),
  });

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-64" /><Skeleton className="h-80" /></div>;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const c = data?.challenge;
  if (!c) return <EmptyState icon={<Trophy className="h-6 w-6" />} title="No challenge live right now" body="A new challenge drops every day at midnight UTC." />;
  const p = data!.entry?.progress ?? 0;
  const joined = Boolean(data!.entry);
  const done = Boolean(data!.entry?.completedAt);
  const quick = c.type === 'steps' ? [1000, 2500, 5000] : c.type === 'water' ? [0.25, 0.5, 1] : c.type === 'distance' ? [0.5, 1, 2] : c.type === 'duration' ? [1, 2, 5] : [10, 20, 25];

  return (
    <div>
      <PageHeader eyebrow="Daily community challenge" title="Today’s challenge" subtitle="One challenge. Everyone. Today. Log progress, climb the board and post your proof." />
      <section className="card relative mb-5 overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-volt/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-72 w-72 rounded-full bg-violet/20 blur-3xl" />
        <div className="relative grid grid-cols-1 items-center gap-8 [&>*:first-child]:mx-auto md:grid-cols-[auto_1fr]">
          <Ring value={p / c.target} size={220} stroke={16} label="Your progress">
            <span className="text-5xl">{c.emoji}</span>
            <span className="num mt-1 text-3xl font-bold"><CountUp value={p} decimals={c.type === 'water' || c.type === 'distance' ? 1 : 0} /></span>
            <span className="text-xs text-muted">of {c.target} {c.unit}</span>
          </Ring>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1.5"><Flame className="h-3.5 w-3.5 text-warning" /> Ends in <Countdown to={data!.endsAt} className="num font-semibold" /></span>
              <span className="flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1.5"><Users className="h-3.5 w-3.5" /> {c.participants} joined · {c.completions} finished</span>
              <span className="flex items-center gap-1 rounded-full bg-volt/15 px-3 py-1.5 font-semibold text-volt-ink"><Zap className="h-3.5 w-3.5" />+{c.xpReward} XP</span>
            </div>
            <h2 className="mt-4 text-4xl font-bold">{c.title}</h2>
            <p className="mt-2 max-w-xl text-muted">{c.description}</p>
            {!joined ? (
              <Button size="lg" className="mt-6" loading={join.isPending} onClick={() => join.mutate(c._id)}>Join challenge</Button>
            ) : done ? (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-success/15 px-4 py-2 text-sm font-semibold text-success">✅ Completed{data!.rank ? ` · Rank #${data!.rank}` : ''}</span>
                {!data!.entry?.proofPostId && <Button leftIcon={<Camera className="h-4 w-4" />} onClick={() => setProof(true)}>Post your proof</Button>}
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                <div className="flex flex-wrap gap-2">
                  {quick.map((q) => <Button key={q} variant="secondary" loading={progress.isPending && progress.variables?.amount === q} onClick={() => progress.mutate({ id: c._id, amount: q })}>+{q} {c.unit}</Button>)}
                </div>
                <form className="flex max-w-xs gap-2" onSubmit={(e) => { e.preventDefault(); const n = Number(amount); if (n > 0) { progress.mutate({ id: c._id, amount: n }); setAmount(''); } }}>
                  <input type="number" inputMode="decimal" min={0} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={`Custom ${c.unit}`} aria-label="Custom amount" className="num h-11 min-w-0 flex-1 rounded-lg bg-surface-2 px-4 text-sm outline-none hairline focus:ring-2 focus:ring-volt/60" />
                  <Button type="submit" aria-label="Add progress"><Plus className="h-4 w-4" /></Button>
                </form>
                {data!.rank && <p className="text-sm text-muted">Current rank <strong className="num text-ink">#{data!.rank}</strong></p>}
              </div>
            )}
          </div>
        </div>
      </section>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Leaderboard challengeId={c._id} target={c.target} />
        <div className="space-y-5">
          <HistoryCalendar />
          <WeeklyXpBoard />
        </div>
      </div>
      <Composer open={proof} onClose={() => { setProof(false); qc.invalidateQueries({ queryKey: ['challenge'] }); }} challengeProof />
    </div>
  );
}
