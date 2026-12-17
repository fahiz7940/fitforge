import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Dumbbell, History, Minus, Plus, Search, Share2, Timer, Trash2, Trophy, X } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cx, kgToLb, lbToKg, localDay } from '@/lib/format';
import { celebrate, haptic } from '@/lib/fx';
import { currentPlanWeek, handleXp, useActivePlans } from '@/lib/queries';
import type { XpResult } from '@/lib/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, IconButton } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Ring } from '@/components/ui/Ring';
import { Sheet } from '@/components/ui/Sheet';
import { PageLoader } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';
import { repTarget, restLabel } from './labels';
import { ShareSheet, type ShareData } from './ShareCard';

interface LSet {
  reps: string;
  weight: string;
  done: boolean;
}
interface LExercise {
  name: string;
  target?: string;
  restSec: number;
  sets: LSet[];
}
interface Draft {
  title: string;
  startedAt: number;
  planId?: string;
  exercises: LExercise[];
}

const DRAFT_KEY = 'ff-logger-draft';
const loadDraft = (): Draft | null => {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
  } catch {
    return null;
  }
};

function useElapsed(start: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((now - start) / 1000));
  return `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:` : ''}${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function RestTimer({ seconds, onDone, onClose }: { seconds: number; onDone: () => void; onClose: () => void }) {
  const [left, setLeft] = useState(seconds);
  const [total, setTotal] = useState(seconds);
  const fired = useRef(false);
  useEffect(() => {
    const t = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (left <= 0 && !fired.current) {
      fired.current = true;
      haptic([200, 100, 200]);
      onDone();
    }
  }, [left, onDone]);
  return (
    <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} className="glass fixed inset-x-3 bottom-20 z-sheet mx-auto flex max-w-md items-center gap-4 rounded-2xl p-3 shadow-lift lg:bottom-6" role="timer" aria-live="polite">
      <Ring value={Math.max(0, left) / total} size={56} stroke={6} color="rgb(var(--cyan))">
        <Timer className="h-4 w-4 text-cyan" />
      </Ring>
      <div className="flex-1">
        <p className="text-xs text-muted">Rest</p>
        <p className="num text-2xl font-bold">{left > 0 ? restLabel(left) : 'Go! 💥'}</p>
      </div>
      <Button size="sm" variant="secondary" onClick={() => { setLeft((l) => l + 15); setTotal((t) => t + 15); }}>+15s</Button>
      <IconButton label="Skip rest" onClick={onClose}><X className="h-5 w-5" /></IconButton>
    </motion.div>
  );
}

export default function LoggerPage() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const user = useAuth((s) => s.user)!;
  const imperial = user.settings.units === 'imperial';
  const plans = useActivePlans();
  const names = useQuery({ queryKey: ['exercise-names'], queryFn: async () => (await api.get<{ items: string[] }>('/workouts/exercise-names')).data.items });
  const [draft, setDraft] = useState<Draft | null>(() => loadDraft());
  const [rest, setRest] = useState<{ key: number; sec: number } | null>(null);
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [result, setResult] = useState<{ prs: { exercise: string; weightKg: number; reps: number; previous: number | null }[]; share: ShareData } | null>(null);
  const [share, setShare] = useState(false);

  // Build a draft from the plan day (or empty) when there isn't one in progress.
  useEffect(() => {
    if (draft || plans.isLoading) return;
    const plan = plans.data?.workout;
    const dayParam = params.get('day');
    if (plan && dayParam !== null) {
      const week = Number(params.get('week') ?? currentPlanWeek(plan));
      const day = plan.data.weeks[week]?.days[Number(dayParam)];
      if (day) {
        setDraft({
          title: day.title,
          startedAt: Date.now(),
          planId: plan._id,
          exercises: day.exercises
            .filter((e) => e.pattern !== 'conditioning')
            .map((e) => ({ name: e.name, target: `${e.sets}×${e.reps} @ RPE ${e.rpe}`, restSec: e.restSec, sets: Array.from({ length: e.sets }, () => ({ reps: String(repTarget(e.reps)), weight: '', done: false })) })),
        });
        return;
      }
    }
    setDraft({ title: 'Freestyle session', startedAt: Date.now(), exercises: [] });
  }, [draft, plans.isLoading, plans.data, params]);

  useEffect(() => {
    if (!draft) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* ignore */
    }
  }, [draft]);

  const elapsed = useElapsed(draft?.startedAt ?? Date.now());
  const update = (fn: (d: Draft) => void) =>
    setDraft((d) => {
      if (!d) return d;
      const copy = JSON.parse(JSON.stringify(d)) as Draft;
      fn(copy);
      return copy;
    });

  const doneSets = draft?.exercises.reduce((s, e) => s + e.sets.filter((x) => x.done).length, 0) ?? 0;
  const totalSets = draft?.exercises.reduce((s, e) => s + e.sets.length, 0) ?? 0;

  const suggestions = useMemo(() => {
    const fromPlan = plans.data?.workout?.data.weeks[0].days.flatMap((d) => d.exercises.map((e) => e.name)) ?? [];
    const all = [...new Set([...(names.data ?? []), ...fromPlan])];
    return all.filter((n) => n.toLowerCase().includes(q.toLowerCase())).slice(0, 12);
  }, [names.data, plans.data, q]);

  const finish = useMutation({
    mutationFn: async () => {
      const d = draft!;
      const exercises = d.exercises
        .map((e) => ({
          name: e.name,
          sets: e.sets
            .filter((s) => s.done && Number(s.reps) > 0)
            .map((s) => ({ reps: Number(s.reps), weightKg: s.weight ? (imperial ? lbToKg(Number(s.weight)) : Number(s.weight)) : 0, done: true })),
        }))
        .filter((e) => e.sets.length);
      if (!exercises.length) throw new Error('Tick off at least one completed set before finishing.');
      const durationMin = Math.max(1, Math.round((Date.now() - d.startedAt) / 60000));
      const r = await api.post<{ log: { volumeKg: number; totalSets: number }; prs: { exercise: string; weightKg: number; reps: number; previous: number | null }[]; xp: XpResult }>('/workouts', {
        title: d.title.trim() || 'Workout',
        durationMin,
        planId: d.planId,
        exercises,
      });
      return { ...r.data, exercises, durationMin };
    },
    onSuccess: (r) => {
      localStorage.removeItem(DRAFT_KEY);
      qc.invalidateQueries({ queryKey: ['workout-stats'] });
      qc.invalidateQueries({ queryKey: ['workouts'] });
      qc.invalidateQueries({ queryKey: ['summary'] });
      qc.invalidateQueries({ queryKey: ['recap'] });
      handleXp(r.xp);
      if (r.prs.length) celebrate('big');
      else celebrate('small');
      setResult({
        prs: r.prs,
        share: {
          title: draft!.title,
          date: localDay(),
          durationMin: r.durationMin,
          volumeKg: r.log.volumeKg,
          sets: r.log.totalSets,
          prs: r.prs,
          streak: r.xp.streak?.current ?? user.streak.current,
          top: r.exercises.map((e) => {
            const best = e.sets.reduce((b, s) => (s.weightKg * (1 + s.reps / 30) > b.weightKg * (1 + b.reps / 30) ? s : b), e.sets[0]);
            return { name: e.name, best: best.weightKg ? `${imperial ? kgToLb(best.weightKg) : best.weightKg}${imperial ? 'lb' : 'kg'} × ${best.reps}` : `${best.reps} reps` };
          }),
        },
      });
    },
    onError: (e) => toast.error('Couldn’t save workout', apiError(e).message),
  });

  if (!draft || plans.isLoading) return <PageLoader label="Setting up your session" />;

  return (
    <div className="pb-24">
      <PageHeader
        eyebrow={draft.planId ? 'From your plan' : 'Workout logger'}
        title={<input aria-label="Workout title" value={draft.title} onChange={(e) => update((d) => { d.title = e.target.value; })} className="w-full bg-transparent font-display outline-none" maxLength={80} />}
        actions={
          <>
            <span className="num flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-2 text-sm font-semibold"><Timer className="h-4 w-4 text-cyan" />{elapsed}</span>
            <Button variant="ghost" size="sm" leftIcon={<History className="h-4 w-4" />} onClick={() => nav('/app/history')}>History</Button>
          </>
        }
      />
      <div className="mb-5 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3">
          <motion.div className="h-full rounded-full bg-volt" animate={{ width: `${totalSets ? (doneSets / totalSets) * 100 : 0}%` }} />
        </div>
        <span className="num text-xs text-muted">{doneSets}/{totalSets} sets</span>
      </div>

      {draft.exercises.length === 0 && (
        <div className="card flex flex-col items-center p-10 text-center">
          <Dumbbell className="h-10 w-10 text-volt-ink" />
          <p className="mt-3 font-semibold">Empty session</p>
          <p className="mt-1 text-sm text-muted">Add exercises as you go, or start from a day in your plan.</p>
          <div className="mt-5 flex gap-2">
            <Button onClick={() => setAdding(true)} leftIcon={<Plus className="h-4 w-4" />}>Add exercise</Button>
            <Button variant="secondary" onClick={() => nav('/app/plans')}>Open plan</Button>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {draft.exercises.map((ex, ei) => (
          <motion.section layout key={`${ex.name}-${ei}`} className="card p-4 sm:p-5">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold">{ex.name}</h2>
                {ex.target && <p className="num text-xs text-muted">Target {ex.target} · rest {restLabel(ex.restSec)}</p>}
              </div>
              <IconButton label={`Remove ${ex.name}`} size="sm" onClick={() => update((d) => { d.exercises.splice(ei, 1); })}><Trash2 className="h-4 w-4 text-muted" /></IconButton>
            </div>
            <div className="grid grid-cols-[32px_1fr_1fr_48px] items-center gap-2 px-1 pb-2 text-2xs font-semibold uppercase tracking-wider text-muted">
              <span>Set</span><span>{imperial ? 'lb' : 'kg'}</span><span>Reps</span><span className="text-center">Done</span>
            </div>
            <div className="space-y-2">
              {ex.sets.map((s, si) => (
                <div key={si} className={cx('grid grid-cols-[32px_1fr_1fr_48px] items-center gap-2 rounded-lg p-1 transition-colors', s.done && 'bg-volt/10')}>
                  <span className="num text-center text-sm font-bold text-muted">{si + 1}</span>
                  <input aria-label={`Set ${si + 1} weight`} type="number" inputMode="decimal" min={0} placeholder="0" value={s.weight} onChange={(e) => update((d) => { d.exercises[ei].sets[si].weight = e.target.value; })} className="num h-11 w-full rounded-lg bg-surface-2 px-3 text-center text-base font-semibold outline-none hairline focus:ring-2 focus:ring-volt/60" />
                  <input aria-label={`Set ${si + 1} reps`} type="number" inputMode="numeric" min={0} placeholder="0" value={s.reps} onChange={(e) => update((d) => { d.exercises[ei].sets[si].reps = e.target.value; })} className="num h-11 w-full rounded-lg bg-surface-2 px-3 text-center text-base font-semibold outline-none hairline focus:ring-2 focus:ring-volt/60" />
                  <button
                    aria-label={s.done ? `Mark set ${si + 1} not done` : `Mark set ${si + 1} done`}
                    aria-pressed={s.done}
                    onClick={() => {
                      const willBeDone = !s.done;
                      update((d) => { d.exercises[ei].sets[si].done = willBeDone; });
                      if (willBeDone) {
                        haptic(15);
                        setRest({ key: Date.now(), sec: ex.restSec });
                      }
                    }}
                    className={cx('mx-auto flex h-11 w-11 items-center justify-center rounded-lg transition-all active:scale-90', s.done ? 'bg-volt text-volt-fg shadow-glow' : 'bg-surface-2 hairline hover:bg-surface-3')}
                  >
                    <Check className="h-5 w-5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="ghost" leftIcon={<Plus className="h-4 w-4" />} onClick={() => update((d) => { const last = d.exercises[ei].sets.at(-1); d.exercises[ei].sets.push({ reps: last?.reps ?? '8', weight: last?.weight ?? '', done: false }); })}>Add set</Button>
              {ex.sets.length > 1 && <Button size="sm" variant="ghost" leftIcon={<Minus className="h-4 w-4" />} onClick={() => update((d) => { d.exercises[ei].sets.pop(); })}>Remove set</Button>}
            </div>
          </motion.section>
        ))}
      </div>

      {draft.exercises.length > 0 && (
        <Button variant="secondary" block className="mt-4" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add exercise</Button>
      )}

      <div className="mt-8 flex flex-col gap-2 sm:flex-row">
        <Button size="lg" className="flex-1" loading={finish.isPending} disabled={!doneSets} onClick={() => finish.mutate()} leftIcon={<Check className="h-5 w-5" />}>Finish workout</Button>
        <Button size="lg" variant="danger" onClick={() => { if (confirm('Discard this workout? Your logged sets will be lost.')) { localStorage.removeItem(DRAFT_KEY); setDraft(null); nav('/app'); } }}>Discard</Button>
      </div>

      <AnimatePresence>{rest && <RestTimer key={rest.key} seconds={rest.sec} onDone={() => toast.info('Rest over. Next set! 💥')} onClose={() => setRest(null)} />}</AnimatePresence>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Add exercise" size="sm">
        <Input placeholder="Search or type a new exercise" value={q} onChange={(e) => setQ(e.target.value)} left={<Search className="h-4 w-4" />} data-autofocus />
        <div className="mt-3 space-y-1.5">
          {q.trim() && !suggestions.some((s) => s.toLowerCase() === q.trim().toLowerCase()) && (
            <button className="w-full rounded-lg bg-volt/10 p-3 text-left text-sm font-semibold text-volt-ink" onClick={() => { update((d) => { d.exercises.push({ name: q.trim().slice(0, 80), restSec: 90, sets: [{ reps: '8', weight: '', done: false }] }); }); setQ(''); setAdding(false); }}>
              + Add “{q.trim()}”
            </button>
          )}
          {suggestions.map((n) => (
            <button key={n} className="w-full rounded-lg bg-surface-2 p-3 text-left text-sm hover:bg-surface-3" onClick={() => { update((d) => { d.exercises.push({ name: n, restSec: 90, sets: [{ reps: '8', weight: '', done: false }, { reps: '8', weight: '', done: false }, { reps: '8', weight: '', done: false }] }); }); setQ(''); setAdding(false); }}>
              {n}
            </button>
          ))}
          {!suggestions.length && !q && <p className="text-sm text-muted">Type an exercise name to add it.</p>}
        </div>
      </Sheet>

      <Sheet open={Boolean(result)} onClose={() => { setResult(null); nav('/app'); }} title="Workout complete!" size="sm">
        {result && (
          <div className="text-center">
            <div className="mx-auto flex h-20 w-20 animate-pop items-center justify-center rounded-3xl bg-volt text-volt-fg shadow-glow-lg">
              {result.prs.length ? <Trophy className="h-10 w-10" /> : <Check className="h-10 w-10" />}
            </div>
            <p className="mt-4 font-display text-2xl font-bold">{result.prs.length ? `${result.prs.length} new PR${result.prs.length > 1 ? 's' : ''}! 🏆` : 'Session logged 💪'}</p>
            <p className="num mt-1 text-sm text-muted">{result.share.durationMin} min · {result.share.sets} sets · {Math.round(result.share.volumeKg).toLocaleString()} kg volume</p>
            {result.prs.length > 0 && (
              <ul className="mt-4 space-y-2 text-left">
                {result.prs.map((p) => (
                  <li key={p.exercise} className="flex items-center justify-between rounded-lg bg-volt/10 p-3 text-sm">
                    <span className="font-semibold">{p.exercise}</span>
                    <span className="num text-volt-ink">{p.weightKg > 0 ? `${imperial ? kgToLb(p.weightKg) : p.weightKg} ${imperial ? 'lb' : 'kg'} × ${p.reps}` : `${p.reps} reps`}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-6 grid grid-cols-2 gap-2">
              <Button variant="secondary" leftIcon={<Share2 className="h-4 w-4" />} onClick={() => setShare(true)}>Share card</Button>
              <Button onClick={() => { setResult(null); nav('/app'); }}>Done</Button>
            </div>
          </div>
        )}
      </Sheet>
      <ShareSheet open={share} onClose={() => setShare(false)} data={result?.share ?? null} />
    </div>
  );
}
