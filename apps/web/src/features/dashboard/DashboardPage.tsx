import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import {
  ArrowRight, Bot, CalendarCheck, ChevronRight, Droplets, Dumbbell, Flame, LineChart, Medal, Plus, Sparkles, Trophy, Users, UsersRound,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { compact, cx, greeting } from '@/lib/format';
import {
  currentPlanWeek, todaysPlanIndex, useActivePlans, useChallengeProgress, useMealLog, useRecap, useSaveMealLog, useSummary,
  useTodayChallenge, useWorkoutStats,
} from '@/lib/queries';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { CountUp } from '@/components/ui/CountUp';
import { Bar, Ring } from '@/components/ui/Ring';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { Countdown } from '@/features/community/Countdown';
import { tipOfTheDay } from './tips';

const tile = { hidden: { opacity: 0, y: 16 }, show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.5, ease: [0.16, 1, 0.3, 1] } }) };

function Tile({ i, className, children }: { i: number; className?: string; children: React.ReactNode }) {
  return (
    <motion.section variants={tile} initial="hidden" animate="show" custom={i} className={cx('card relative overflow-hidden p-5', className)}>
      {children}
    </motion.section>
  );
}

function HeroTile() {
  const user = useAuth((s) => s.user)!;
  const { data: s, isLoading } = useSummary();
  return (
    <Tile i={0} className="md:col-span-2">
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-volt/15 blur-3xl" />
      <div className="relative flex flex-wrap items-center gap-6">
        <Ring value={s?.levelProgress ?? 0} size={124} stroke={11} label="Level progress">
          <span className="eyebrow">Level</span>
          <span className="num text-4xl font-bold leading-none">{s?.level ?? user.level}</span>
        </Ring>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">{greeting()},</p>
          <h1 className="truncate text-3xl font-bold">{user.name.split(' ')[0]} 👋</h1>
          {isLoading ? (
            <Skeleton className="mt-3 h-5 w-48" />
          ) : (
            <p className="mt-2 text-sm text-muted">
              <span className="font-semibold text-volt-ink">{s?.levelTitle}</span> ·{' '}
              <span className="num">{compact((s?.nextLevelXp ?? 0) - (s?.xp ?? 0))}</span> XP to level {(s?.level ?? 1) + 1}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1.5 text-sm font-semibold text-warning">
              <Flame className="h-4 w-4" /> <CountUp value={user.streak.current} /> day streak
            </span>
            <span className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-volt-ink" /> <CountUp value={user.xp} /> XP
            </span>
            <span className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-sm font-semibold">
              <Dumbbell className="h-4 w-4 text-cyan" /> {user.stats.workouts} workouts
            </span>
          </div>
        </div>
      </div>
    </Tile>
  );
}

function TodayWorkoutTile() {
  const { data, isLoading, error, refetch } = useActivePlans();
  const stats = useWorkoutStats(14);
  if (isLoading) return <Tile i={1}><Skeleton className="h-40" /></Tile>;
  if (error) return <Tile i={1}><ErrorState error={error} onRetry={refetch} className="border-0 shadow-none" /></Tile>;
  const plan = data?.workout;
  if (!plan)
    return (
      <Tile i={1}>
        <p className="eyebrow">Today’s workout</p>
        <p className="mt-3 font-semibold">No plan yet</p>
        <p className="mt-1 text-sm text-muted">Generate your personalised program in one tap.</p>
        <Link to="/app/plans" className="mt-4 inline-block"><Button size="sm">Create plan</Button></Link>
      </Tile>
    );
  const idx = todaysPlanIndex(plan, stats.data?.activeDays);
  const week = currentPlanWeek(plan);
  const day = plan.data.weeks[week].days[idx];
  const doneToday = stats.data?.activeDays.includes(new Date().toISOString().slice(0, 10));
  return (
    <Tile i={1}>
      <div className="flex items-center justify-between">
        <p className="eyebrow">Today’s workout</p>
        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-2xs font-medium text-muted">Week {week + 1} · {plan.data.weeks[week].focus}</span>
      </div>
      <h2 className="mt-3 text-xl font-bold">{day.title}</h2>
      <p className="text-sm text-muted">{day.focus} · ~{day.estMin} min</p>
      <ul className="mt-3 space-y-1 text-sm">
        {day.exercises.slice(0, 4).map((e) => (
          <li key={e.name} className="flex justify-between gap-2"><span className="truncate">{e.name}</span><span className="num shrink-0 text-muted">{e.sets}×{e.reps}</span></li>
        ))}
        {day.exercises.length > 4 && <li className="text-xs text-muted">+{day.exercises.length - 4} more</li>}
      </ul>
      <Link to={`/app/log?day=${idx}`} className="mt-4 block">
        <Button block rightIcon={<ArrowRight className="h-4 w-4" />}>{doneToday ? 'Log another session' : 'Start workout'}</Button>
      </Link>
    </Tile>
  );
}

function ChallengeTile() {
  const { data, isLoading } = useTodayChallenge();
  const progress = useChallengeProgress();
  if (isLoading) return <Tile i={2}><Skeleton className="h-40" /></Tile>;
  const c = data?.challenge;
  if (!c) return <Tile i={2}><p className="eyebrow">Daily challenge</p><p className="mt-3 text-sm text-muted">Today’s challenge is being forged. Check back soon.</p></Tile>;
  const p = data?.entry?.progress ?? 0;
  const pct = p / c.target;
  const step = c.type === 'steps' ? 1000 : c.type === 'water' ? 0.5 : c.type === 'distance' ? 1 : c.type === 'duration' ? 1 : 10;
  return (
    <Tile i={2}>
      <div className="flex items-center justify-between">
        <p className="eyebrow">Daily challenge</p>
        <Countdown to={data!.endsAt} className="num text-xs text-muted" />
      </div>
      <div className="mt-3 flex items-center gap-4">
        <Ring value={pct} size={92} stroke={9} label="Challenge progress">
          <span className="text-2xl">{c.emoji}</span>
        </Ring>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold leading-tight">{c.title}</h2>
          <p className="num mt-1 text-sm"><span className="font-bold text-volt-ink">{p}</span> / {c.target} {c.unit}</p>
          <p className="text-xs text-muted">{data?.rank ? `Rank #${data.rank}` : `${c.participants} joined`} · +{c.xpReward} XP</p>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        {data?.entry?.completedAt ? (
          <Link to="/app/challenges" className="flex-1"><Button block variant="secondary">Completed ✓ · View board</Button></Link>
        ) : (
          <>
            <Button className="flex-1" variant="secondary" loading={progress.isPending} onClick={() => progress.mutate({ id: c._id, amount: step })}>+{step} {c.unit}</Button>
            <Link to="/app/challenges"><Button variant="ghost" aria-label="Open challenge"><ChevronRight className="h-5 w-5" /></Button></Link>
          </>
        )}
      </div>
    </Tile>
  );
}

function NutritionTile() {
  const { data, isLoading } = useMealLog();
  const save = useSaveMealLog();
  if (isLoading) return <Tile i={3}><Skeleton className="h-40" /></Tile>;
  const t = data?.targets;
  const eaten = (data?.meals ?? []).reduce((a, m) => ({ kcal: a.kcal + m.kcal, protein: a.protein + m.protein, carbs: a.carbs + m.carbs, fat: a.fat + m.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const water = data?.waterMl ?? 0;
  const waterTarget = t?.waterMl ?? 2500;
  return (
    <Tile i={3}>
      <div className="flex items-center justify-between">
        <p className="eyebrow">Nutrition today</p>
        <Link to="/app/nutrition" className="text-xs font-semibold text-volt-ink hover:underline">Log meal</Link>
      </div>
      <div className="mt-3 flex items-center gap-4">
        <Ring value={t ? eaten.kcal / t.kcal : 0} size={92} stroke={9} color="rgb(var(--cyan))" label="Calories eaten">
          <span className="num text-lg font-bold leading-none">{eaten.kcal}</span>
          <span className="text-2xs text-muted">/ {t?.kcal ?? '—'}</span>
        </Ring>
        <div className="flex-1 space-y-2">
          {(['protein', 'carbs', 'fat'] as const).map((k) => (
            <div key={k}>
              <div className="flex justify-between text-xs"><span className="capitalize text-muted">{k}</span><span className="num">{eaten[k]}/{t?.[k] ?? '—'}g</span></div>
              <Bar value={t ? eaten[k] / t[k] : 0} className="mt-1 h-1.5" color={k === 'protein' ? 'bg-volt' : k === 'carbs' ? 'bg-cyan' : 'bg-violet'} />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-4 flex items-center gap-3 rounded-lg bg-surface-2 p-3">
        <Droplets className="h-5 w-5 text-cyan" />
        <div className="flex-1">
          <p className="num text-sm font-semibold">{(water / 1000).toFixed(2)} / {(waterTarget / 1000).toFixed(1)} L</p>
          <Bar value={water / waterTarget} className="mt-1 h-1.5" color="bg-cyan" />
        </div>
        <Button size="sm" variant="secondary" onClick={() => save.mutate({ meals: data?.meals ?? [], waterMl: water + 250 })} aria-label="Add 250 ml water">
          <Plus className="h-4 w-4" /> 250ml
        </Button>
      </div>
    </Tile>
  );
}

function VolumeTile() {
  const { data, isLoading } = useWorkoutStats(56);
  return (
    <Tile i={4} className="md:col-span-2">
      <div className="flex items-center justify-between">
        <div>
          <p className="eyebrow">Training volume · 8 weeks</p>
          <p className="num mt-1 text-2xl font-bold">{compact(data?.totals.volume ?? 0)} kg <span className="text-sm font-medium text-muted">· {data?.totals.sessions ?? 0} sessions</span></p>
        </div>
        <Link to="/app/progress"><Button size="sm" variant="ghost" rightIcon={<LineChart className="h-4 w-4" />}>Progress</Button></Link>
      </div>
      <div className="mt-4 h-40">
        {isLoading ? (
          <Skeleton className="h-full" />
        ) : !data?.weekly.length ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted">
            <Dumbbell className="mb-2 h-6 w-6" /> Log your first workout to see your volume climb.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.weekly} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
              <defs>
                <linearGradient id="vol" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgb(var(--volt))" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="rgb(var(--volt))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="week" tickFormatter={(w: string) => w.slice(5)} tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: 'rgb(var(--surface-2))', border: 'none', borderRadius: 12, color: 'rgb(var(--text))' }} formatter={(v: number) => [`${compact(v)} kg`, 'Volume']} labelFormatter={(l: string) => `Week of ${l}`} />
              <Area type="monotone" dataKey="volume" stroke="rgb(var(--volt))" strokeWidth={2.5} fill="url(#vol)" />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </Tile>
  );
}

function RecapTile() {
  const { data } = useRecap();
  const { data: s } = useSummary();
  const latest = s?.badges.filter((b) => b.earnedAt).sort((a, b) => (b.earnedAt! > a.earnedAt! ? 1 : -1)).slice(0, 4) ?? [];
  return (
    <Tile i={5}>
      <p className="eyebrow">This week</p>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[[data?.workouts ?? 0, 'sessions'], [data?.prs ?? 0, 'PRs'], [data?.xp ?? 0, 'XP']].map(([v, l]) => (
          <div key={l as string} className="rounded-lg bg-surface-2 py-2.5">
            <p className="num text-xl font-bold"><CountUp value={v as number} /></p>
            <p className="text-2xs text-muted">{l}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">{data?.headline ?? ' '}</p>
      <div className="mt-4 flex items-center justify-between">
        <div className="flex gap-1.5">
          {latest.length ? latest.map((b) => <span key={b.key} title={b.name} className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-2 text-lg">{b.icon}</span>) : <span className="text-xs text-muted">No badges yet. Your first one is one workout away.</span>}
        </div>
        <Medal className="h-5 w-5 text-muted" />
      </div>
    </Tile>
  );
}

function QuickLinks() {
  const links = [
    { to: '/app/plans', icon: CalendarCheck, label: 'My plan', color: 'text-volt-ink' },
    { to: '/app/coach', icon: Bot, label: 'Ask coach', color: 'text-cyan' },
    { to: '/app/clubs', icon: UsersRound, label: 'Clubs', color: 'text-violet' },
    { to: '/app/buddies', icon: Users, label: 'Find a buddy', color: 'text-warning' },
    { to: '/app/challenges', icon: Trophy, label: 'Leaderboard', color: 'text-success' },
    { to: '/app/history', icon: Dumbbell, label: 'History', color: 'text-danger' },
  ];
  return (
    <Tile i={6} className="md:col-span-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm"><Sparkles className="h-4 w-4 text-volt-ink" /> <span className="text-muted">Tip:</span> {tipOfTheDay()}</p>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {links.map((l) => (
          <Link key={l.to} to={l.to} className="flex flex-col items-center gap-2 rounded-xl bg-surface-2 p-3 text-center text-xs font-medium transition-all hover:-translate-y-0.5 hover:bg-surface-3">
            <l.icon className={cx('h-5 w-5', l.color)} />
            {l.label}
          </Link>
        ))}
      </div>
    </Tile>
  );
}

function LeaderPreview() {
  const { data } = useTodayChallenge();
  if (!data?.top.length) return null;
  return (
    <Tile i={7}>
      <p className="eyebrow">Today’s top 5</p>
      <ol className="mt-3 space-y-2">
        {data.top.map((r) => (
          <li key={r.user._id} className="flex items-center gap-2.5 text-sm">
            <span className={cx('num w-5 text-center font-bold', r.rank === 1 ? 'text-warning' : 'text-muted')}>{r.rank}</span>
            <Avatar src={r.user.avatarUrl} name={r.user.name} size="xs" />
            <Link to={`/app/u/${r.user.username}`} className="flex-1 truncate hover:underline">{r.user.name}</Link>
            <span className="num text-volt-ink">{r.progress}</span>
          </li>
        ))}
      </ol>
    </Tile>
  );
}

export default function DashboardPage() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <HeroTile />
      <ChallengeTile />
      <TodayWorkoutTile />
      <NutritionTile />
      <RecapTile />
      <VolumeTile />
      <LeaderPreview />
      <QuickLinks />
    </div>
  );
}
