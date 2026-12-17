import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRightLeft, ChevronDown, Clock, Dumbbell, Flame, Info, Play, RefreshCcw, Snowflake } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { cx } from '@/lib/format';
import { currentPlanWeek } from '@/lib/queries';
import type { PlanExercise, WorkoutPlan } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { toast } from '@/components/ui/Toast';
import { PATTERN_LABEL, restLabel } from './labels';

function SwapSheet({ plan, dayIndex, exIndex, ex, onClose }: { plan: WorkoutPlan; dayIndex: number; exIndex: number; ex: PlanExercise | null; onClose: () => void }) {
  const qc = useQueryClient();
  const swap = useMutation({
    mutationFn: (replacement: string) => api.post(`/plans/${plan._id}/swap-exercise`, { dayIndex, exIndex, replacement }),
    onSuccess: (r) => {
      qc.setQueryData(['plans', 'active'], (old: { workout: WorkoutPlan } | undefined) => (old ? { ...old, workout: r.data } : old));
      toast.success('Exercise swapped', 'Applied to every week of this block.');
      onClose();
    },
    onError: (e) => toast.error('Swap failed', apiError(e).message),
  });
  return (
    <Sheet open={Boolean(ex)} onClose={onClose} title="Swap exercise" size="sm">
      {ex && (
        <>
          <p className="text-sm text-muted">Replace <strong className="text-ink">{ex.name}</strong> with a {PATTERN_LABEL[ex.pattern]?.toLowerCase() ?? 'similar'} alternative that fits your equipment and injuries:</p>
          <div className="mt-4 space-y-2">
            {ex.substitutions.length ? (
              ex.substitutions.map((s) => (
                <button key={s} disabled={swap.isPending} onClick={() => swap.mutate(s)} className="flex w-full items-center justify-between rounded-lg bg-surface-2 p-4 text-left text-sm font-medium transition-colors hairline hover:bg-surface-3 disabled:opacity-50">
                  {s}
                  <ArrowRightLeft className="h-4 w-4 text-volt-ink" />
                </button>
              ))
            ) : (
              <p className="text-sm text-muted">No alternatives available for your equipment.</p>
            )}
          </div>
        </>
      )}
    </Sheet>
  );
}

export function WorkoutPlanView({ plan }: { plan: WorkoutPlan }) {
  const [week, setWeek] = useState(currentPlanWeek(plan));
  const [open, setOpen] = useState<number>(0);
  const [swapTarget, setSwapTarget] = useState<{ dayIndex: number; exIndex: number; ex: PlanExercise } | null>(null);
  const [cueOpen, setCueOpen] = useState<string | null>(null);
  const qc = useQueryClient();
  const regenDay = useMutation({
    mutationFn: (dayIndex: number) => api.post(`/plans/${plan._id}/regenerate-day`, { dayIndex }),
    onSuccess: (r) => {
      qc.setQueryData(['plans', 'active'], (old: { workout: WorkoutPlan } | undefined) => (old ? { ...old, workout: r.data } : old));
      toast.success('New exercises for that day');
    },
    onError: (e) => toast.error('Couldn’t regenerate', apiError(e).message),
  });
  const w = plan.data.weeks[week];

  return (
    <div>
      <div className="mb-4 grid grid-cols-4 gap-2">
        {plan.data.weeks.map((wk, i) => (
          <button key={wk.week} onClick={() => setWeek(i)} aria-pressed={week === i} className={cx('rounded-xl p-3 text-left transition-all', week === i ? 'bg-volt text-volt-fg shadow-glow' : 'bg-surface-1 hairline hover:bg-surface-2')}>
            <p className="font-mono text-2xs font-bold uppercase tracking-wider opacity-70">Week {wk.week}</p>
            <p className="mt-0.5 text-sm font-semibold">{wk.focus}</p>
          </button>
        ))}
      </div>
      <p className="mb-5 flex items-start gap-2 rounded-xl bg-surface-2 p-3 text-sm text-muted"><Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan" />{w.note}</p>

      <div className="space-y-3">
        {w.days.map((d, di) => {
          const isOpen = open === di;
          return (
            <div key={d.day} className="card overflow-hidden">
              <button className="flex w-full items-center gap-4 p-4 text-left sm:p-5" onClick={() => setOpen(isOpen ? -1 : di)} aria-expanded={isOpen}>
                <span className="num flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2 font-bold">D{d.day}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-lg font-semibold">{d.title}</p>
                  <p className="truncate text-sm text-muted">{d.focus}</p>
                </div>
                <span className="hidden items-center gap-1 text-sm text-muted sm:flex"><Clock className="h-4 w-4" /> {d.estMin} min</span>
                <ChevronDown className={cx('h-5 w-5 shrink-0 transition-transform', isOpen && 'rotate-180')} />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className="border-t px-4 pb-5 pt-4 sm:px-5">
                      <div className="mb-4 flex items-start gap-2 text-sm text-muted"><Flame className="mt-0.5 h-4 w-4 shrink-0 text-warning" /><span><strong className="text-ink">Warm-up:</strong> {d.warmup.join(' · ')}</span></div>
                      <ol className="space-y-2">
                        {d.exercises.map((e, ei) => (
                          <li key={`${e.name}-${ei}`} className="rounded-xl bg-surface-2 p-3.5">
                            <div className="flex items-start gap-3">
                              <span className="num mt-0.5 w-5 shrink-0 text-sm font-bold text-muted">{ei + 1}</span>
                              <div className="min-w-0 flex-1">
                                <button className="text-left font-semibold hover:text-volt-ink" onClick={() => setCueOpen(cueOpen === `${di}-${ei}` ? null : `${di}-${ei}`)}>{e.name}</button>
                                <div className="mt-1.5 flex flex-wrap gap-1.5 text-2xs">
                                  <span className="num rounded-md bg-volt/15 px-2 py-1 font-bold text-volt-ink">{e.sets} × {e.reps}</span>
                                  <span className="num rounded-md bg-surface-3 px-2 py-1">Rest {restLabel(e.restSec)}</span>
                                  <span className="num rounded-md bg-surface-3 px-2 py-1">RPE {e.rpe}</span>
                                  {e.tempo !== 'steady' && e.tempo !== 'hold' && <span className="num rounded-md bg-surface-3 px-2 py-1">Tempo {e.tempo}</span>}
                                  <span className="rounded-md bg-surface-3 px-2 py-1 text-muted">{PATTERN_LABEL[e.pattern] ?? e.pattern}</span>
                                </div>
                                <AnimatePresence>
                                  {cueOpen === `${di}-${ei}` && (
                                    <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-2 text-sm text-muted">💡 {e.cue}</motion.p>
                                  )}
                                </AnimatePresence>
                              </div>
                              {e.substitutions.length > 0 && (
                                <button className="shrink-0 rounded-lg p-2 text-muted hover:bg-surface-3 hover:text-ink" aria-label={`Swap ${e.name}`} onClick={() => setSwapTarget({ dayIndex: di, exIndex: ei, ex: e })}>
                                  <ArrowRightLeft className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ol>
                      <div className="mt-4 flex items-start gap-2 text-sm text-muted"><Snowflake className="mt-0.5 h-4 w-4 shrink-0 text-cyan" /><span><strong className="text-ink">Cool-down:</strong> {d.cooldown.join(' · ')}</span></div>
                      <div className="mt-5 flex flex-wrap gap-2">
                        <Link to={`/app/log?day=${di}&week=${week}`}><Button leftIcon={<Play className="h-4 w-4" />}>Start this workout</Button></Link>
                        <Button variant="ghost" leftIcon={<RefreshCcw className="h-4 w-4" />} loading={regenDay.isPending && regenDay.variables === di} onClick={() => regenDay.mutate(di)}>New exercises</Button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      <div className="card mt-6 p-5">
        <h3 className="flex items-center gap-2 font-semibold"><Dumbbell className="h-5 w-5 text-volt-ink" /> How you’ll progress</h3>
        <ul className="mt-3 space-y-2 text-sm text-muted">
          {plan.data.progression.map((p) => <li key={p} className="flex gap-2"><span className="text-volt-ink">→</span>{p}</li>)}
          {plan.data.safetyNotes.map((p) => <li key={p} className="flex gap-2 text-warning"><span>⚠</span>{p}</li>)}
        </ul>
      </div>
      <SwapSheet plan={plan} dayIndex={swapTarget?.dayIndex ?? 0} exIndex={swapTarget?.exIndex ?? 0} ex={swapTarget?.ex ?? null} onClose={() => setSwapTarget(null)} />
    </div>
  );
}
