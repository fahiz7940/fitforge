import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Clock, Dumbbell, Trash2, Trophy } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { compact, cx, weight } from '@/lib/format';
import { useCursorList, useInView } from '@/lib/hooks';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton, Spinner } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';

interface Log {
  _id: string;
  title: string;
  date: string;
  durationMin: number;
  volumeKg: number;
  totalSets: number;
  prCount: number;
  exercises: { name: string; sets: { reps: number; weightKg: number; isPR?: boolean }[] }[];
}

export default function HistoryPage() {
  const units = useAuth((s) => s.user?.settings.units ?? 'metric');
  const list = useCursorList<Log>(['workouts'], '/workouts');
  const [open, setOpen] = useState<string | null>(null);
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/workouts/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workouts'] });
      qc.invalidateQueries({ queryKey: ['workout-stats'] });
      toast.success('Workout deleted');
    },
    onError: (e) => toast.error('Delete failed', apiError(e).message),
  });
  const sentinel = useInView<HTMLDivElement>(() => list.hasNextPage && !list.isFetchingNextPage && list.fetchNextPage(), list.hasNextPage);
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div>
      <PageHeader eyebrow="Training log" title="Workout history" actions={<Link to="/app/log"><Button size="sm">Log workout</Button></Link>} />
      {list.isLoading ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !items.length ? (
        <EmptyState icon={<Dumbbell className="h-6 w-6" />} title="No workouts yet" body="Your sessions, PRs and volume will show up here." action={<Link to="/app/log"><Button>Log your first workout</Button></Link>} />
      ) : (
        <div className="space-y-3">
          {items.map((l) => (
            <article key={l._id} className="card overflow-hidden">
              <button className="flex w-full items-center gap-4 p-4 text-left" onClick={() => setOpen(open === l._id ? null : l._id)} aria-expanded={open === l._id}>
                <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-surface-2">
                  <span className="text-2xs uppercase text-muted">{new Date(l.date).toLocaleDateString(undefined, { month: 'short' })}</span>
                  <span className="num font-bold leading-none">{new Date(l.date).getDate()}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{l.title}</p>
                  <p className="num flex flex-wrap gap-x-3 text-xs text-muted">
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{l.durationMin} min</span>
                    <span>{l.totalSets} sets</span>
                    <span>{compact(l.volumeKg)} kg</span>
                  </p>
                </div>
                {l.prCount > 0 && <span className="flex items-center gap-1 rounded-full bg-volt/15 px-2 py-1 text-xs font-bold text-volt-ink"><Trophy className="h-3.5 w-3.5" />{l.prCount}</span>}
                <ChevronDown className={cx('h-5 w-5 shrink-0 text-muted transition-transform', open === l._id && 'rotate-180')} />
              </button>
              {open === l._id && (
                <div className="border-t p-4">
                  <ul className="space-y-3">
                    {l.exercises.map((e) => (
                      <li key={e.name}>
                        <p className="text-sm font-semibold">{e.name}</p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {e.sets.map((s, i) => (
                            <span key={i} className={cx('num rounded-md px-2 py-1 text-xs', s.isPR ? 'bg-volt/20 text-volt-ink' : 'bg-surface-2')}>
                              {s.weightKg ? weight(s.weightKg, units) : 'BW'} × {s.reps}{s.isPR && ' 🏆'}
                            </span>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 flex justify-end">
                    <IconButton label="Delete workout" onClick={() => confirm('Delete this workout?') && del.mutate(l._id)}><Trash2 className="h-4 w-4 text-danger" /></IconButton>
                  </div>
                </div>
              )}
            </article>
          ))}
          <div ref={sentinel} className="flex justify-center py-4">{list.isFetchingNextPage && <Spinner />}</div>
        </div>
      )}
    </div>
  );
}
