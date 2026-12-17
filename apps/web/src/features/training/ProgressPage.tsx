import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Camera, ImagePlus, Ruler, Scale, Trophy } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cx, kgToLb, lbToKg, weight } from '@/lib/format';
import { handleXp } from '@/lib/queries';
import { uploadMedia, validateFile } from '@/lib/upload';
import type { XpResult } from '@/lib/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Controls';
import { Input, Select } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';

interface Metric {
  _id: string;
  date: string;
  weightKg?: number;
  waist?: number;
  chest?: number;
  hips?: number;
  arm?: number;
  thigh?: number;
  photoUrl?: string;
}
interface PR {
  _id: string;
  exercise: string;
  e1rm: number;
  weightKg: number;
  reps: number;
  achievedAt: string;
}

const tooltipStyle = { background: 'rgb(var(--surface-2))', border: 'none', borderRadius: 12, color: 'rgb(var(--text))' };
const axisTick = { fill: 'rgb(var(--muted))', fontSize: 11 };

/** Draggable before/after comparison. Keyboard accessible via the range input. */
export function BeforeAfter({ before, after }: { before: Metric; after: Metric }) {
  const [pos, setPos] = useState(50);
  const ref = useRef<HTMLDivElement>(null);
  const move = (clientX: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (r) setPos(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  };
  return (
    <div>
      <div ref={ref} className="relative aspect-[3/4] w-full touch-none select-none overflow-hidden rounded-xl bg-surface-2" onPointerMove={(e) => e.buttons && move(e.clientX)} onPointerDown={(e) => move(e.clientX)}>
        <img src={after.photoUrl} alt="After" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <img src={before.photoUrl} alt="Before" className="absolute inset-0 h-full w-full object-cover" />
        </div>
        <div className="absolute inset-y-0 w-0.5 bg-volt shadow-glow" style={{ left: `${pos}%` }}>
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-volt px-2 py-1 text-xs font-bold text-volt-fg">⇆</div>
        </div>
        <span className="glass absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold">Before · {new Date(before.date).toLocaleDateString()}</span>
        <span className="glass absolute right-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold">After · {new Date(after.date).toLocaleDateString()}</span>
      </div>
      <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} className="mt-3 w-full accent-[rgb(var(--volt))]" aria-label="Before/after comparison slider" />
    </div>
  );
}

function LogMetricSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const units = useAuth((s) => s.user?.settings.units ?? 'metric');
  const [v, setV] = useState<Record<string, string>>({});
  const [file, setFile] = useState<File | null>(null);
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: async () => {
      const num = (k: string) => (v[k] ? Number(v[k]) : undefined);
      let photoUrl: string | undefined;
      if (file) photoUrl = (await uploadMedia(file, 'progress')).url;
      const w = num('weight');
      return (await api.post<{ xp: XpResult }>('/progress/metrics', {
        weightKg: w ? (units === 'imperial' ? lbToKg(w) : w) : undefined,
        waist: num('waist'), chest: num('chest'), hips: num('hips'), arm: num('arm'), thigh: num('thigh'), photoUrl,
      })).data;
    },
    onSuccess: (d) => {
      handleXp(d.xp);
      qc.invalidateQueries({ queryKey: ['metrics'] });
      qc.invalidateQueries({ queryKey: ['photos'] });
      toast.success('Progress logged');
      setV({});
      setFile(null);
      onClose();
    },
    onError: (e) => toast.error('Couldn’t save', apiError(e).message),
  });
  const hasAny = Object.values(v).some(Boolean) || file;
  return (
    <Sheet open={open} onClose={onClose} title="Log progress" footer={<Button block loading={m.isPending} disabled={!hasAny} onClick={() => m.mutate()}>Save entry</Button>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={`Weight (${units === 'imperial' ? 'lb' : 'kg'})`} type="number" inputMode="decimal" value={v.weight ?? ''} onChange={(e) => setV({ ...v, weight: e.target.value })} />
        {(['waist', 'chest', 'hips', 'arm', 'thigh'] as const).map((k) => (
          <Input key={k} label={`${k[0].toUpperCase()}${k.slice(1)} (cm)`} type="number" inputMode="decimal" value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
        ))}
      </div>
      <label className="mt-5 flex cursor-pointer items-center gap-3 rounded-xl bg-surface-2 p-4 text-sm hairline hover:bg-surface-3">
        <ImagePlus className="h-5 w-5 text-volt-ink" />
        <span className="flex-1">{file ? file.name : 'Add a progress photo (private to you)'}</span>
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const err = validateFile(f, false);
          if (err) return toast.error(err);
          setFile(f);
        }} />
      </label>
    </Sheet>
  );
}

export default function ProgressPage() {
  const units = useAuth((s) => s.user?.settings.units ?? 'metric');
  const [tab, setTab] = useState<'body' | 'strength' | 'photos'>('body');
  const [logOpen, setLogOpen] = useState(false);
  const metrics = useQuery({ queryKey: ['metrics'], queryFn: async () => (await api.get<{ items: Metric[] }>('/progress/metrics', { params: { days: 365 } })).data.items });
  const prs = useQuery({ queryKey: ['prs'], queryFn: async () => (await api.get<{ items: PR[] }>('/workouts/prs')).data.items, enabled: tab === 'strength' });
  const [exercise, setExercise] = useState('');
  const history = useQuery({
    queryKey: ['ex-history', exercise],
    queryFn: async () => (await api.get<{ series: { date: string; e1rm: number }[] }>('/workouts/exercise-history', { params: { name: exercise } })).data.series,
    enabled: Boolean(exercise),
  });
  const photos = useQuery({ queryKey: ['photos'], queryFn: async () => (await api.get<{ items: Metric[] }>('/progress/photos')).data.items, enabled: tab === 'photos' });

  const weightSeries = useMemo(
    () => (metrics.data ?? []).filter((m) => m.weightKg).map((m) => ({ date: m.date.slice(5, 10), weight: units === 'imperial' ? kgToLb(m.weightKg!) : m.weightKg })),
    [metrics.data, units],
  );
  const latest = [...(metrics.data ?? [])].reverse().find((m) => m.weightKg);
  const first = metrics.data?.find((m) => m.weightKg);
  const delta = latest && first ? (latest.weightKg! - first.weightKg!) : 0;
  const measurements = [...(metrics.data ?? [])].reverse().find((m) => m.waist || m.chest || m.arm);

  return (
    <div>
      <PageHeader eyebrow="Progress" title="Your transformation" subtitle="Weight, measurements, strength and photos. Proof that it’s working." actions={<Button leftIcon={<Scale className="h-4 w-4" />} onClick={() => setLogOpen(true)}>Log progress</Button>} />
      <Segmented id="prog" value={tab} onChange={setTab} className="mb-5" options={[{ value: 'body', label: 'Body' }, { value: 'strength', label: 'Strength' }, { value: 'photos', label: 'Photos' }]} />

      {tab === 'body' && (
        metrics.isLoading ? <Skeleton className="h-72" /> : metrics.error ? <ErrorState error={metrics.error} onRetry={() => metrics.refetch()} /> : (
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="card p-5 lg:col-span-2">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="eyebrow">Bodyweight</p>
                  <p className="num mt-1 text-3xl font-bold">{weight(latest?.weightKg, units)}</p>
                </div>
                {first && latest && first !== latest && (
                  <span className={cx('num rounded-full px-3 py-1 text-sm font-semibold', delta <= 0 ? 'bg-success/15 text-success' : 'bg-cyan/15 text-cyan')}>
                    {delta > 0 ? '+' : ''}{units === 'imperial' ? kgToLb(delta) : Math.round(delta * 10) / 10} {units === 'imperial' ? 'lb' : 'kg'} since start
                  </span>
                )}
              </div>
              <div className="mt-4 h-64">
                {weightSeries.length < 2 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted">
                    <Scale className="mb-2 h-6 w-6" /> Log your weight twice to unlock your trend line.
                  </div>
                ) : (
                  <ResponsiveContainer>
                    <LineChart data={weightSeries} margin={{ left: -16, right: 8, top: 8 }}>
                      <CartesianGrid stroke="rgb(var(--line) / var(--line-alpha))" vertical={false} />
                      <XAxis dataKey="date" tick={axisTick} axisLine={false} tickLine={false} />
                      <YAxis domain={['dataMin - 2', 'dataMax + 2']} tick={axisTick} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Line type="monotone" dataKey="weight" stroke="rgb(var(--volt))" strokeWidth={3} dot={{ r: 3, fill: 'rgb(var(--volt))' }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
            <section className="card p-5">
              <p className="eyebrow flex items-center gap-2"><Ruler className="h-4 w-4" /> Latest measurements</p>
              {measurements ? (
                <ul className="mt-4 divide-y text-sm">
                  {(['waist', 'chest', 'hips', 'arm', 'thigh'] as const).filter((k) => measurements[k]).map((k) => (
                    <li key={k} className="flex justify-between py-2.5"><span className="capitalize text-muted">{k}</span><span className="num font-semibold">{measurements[k]} cm</span></li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-muted">Track waist, chest, arms and more. Measurements often move before the scale does.</p>
              )}
              <Button variant="secondary" block className="mt-4" onClick={() => setLogOpen(true)}>Add measurements</Button>
            </section>
          </div>
        )
      )}

      {tab === 'strength' && (
        prs.isLoading ? <Skeleton className="h-72" /> : !prs.data?.length ? (
          <EmptyState icon={<Trophy className="h-6 w-6" />} title="No personal records yet" body="Log the same exercise twice. When you beat your best, we’ll celebrate and chart it here." />
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="card p-5 lg:col-span-2">
              <Select label="Estimated 1-rep max trend" value={exercise} onChange={(e) => setExercise(e.target.value)} options={[{ value: '', label: 'Choose an exercise' }, ...prs.data.map((p) => ({ value: p.exercise, label: p.exercise }))]} />
              <div className="mt-4 h-64">
                {!exercise ? (
                  <p className="flex h-full items-center justify-center text-sm text-muted">Pick a lift to see your strength curve.</p>
                ) : history.isLoading ? <Skeleton className="h-full" /> : (
                  <ResponsiveContainer>
                    <LineChart data={(history.data ?? []).map((s) => ({ date: s.date.slice(5, 10), e1rm: units === 'imperial' ? kgToLb(s.e1rm) : s.e1rm }))} margin={{ left: -16, right: 8, top: 8 }}>
                      <CartesianGrid stroke="rgb(var(--line) / var(--line-alpha))" vertical={false} />
                      <XAxis dataKey="date" tick={axisTick} axisLine={false} tickLine={false} />
                      <YAxis tick={axisTick} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Line type="monotone" dataKey="e1rm" stroke="rgb(var(--cyan))" strokeWidth={3} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
            <section className="card p-5">
              <p className="eyebrow">Personal records</p>
              <ul className="mt-3 space-y-2">
                {prs.data.map((p) => (
                  <li key={p._id}>
                    <button onClick={() => setExercise(p.exercise)} className={cx('flex w-full items-center justify-between rounded-lg p-2.5 text-left text-sm transition-colors', exercise === p.exercise ? 'bg-volt/10' : 'hover:bg-surface-2')}>
                      <span className="truncate font-medium">{p.exercise}</span>
                      <span className="num shrink-0 text-volt-ink">{p.weightKg ? `${weight(p.weightKg, units)} × ${p.reps}` : `${p.reps} reps`}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )
      )}

      {tab === 'photos' && (
        photos.isLoading ? <Skeleton className="h-72" /> : (photos.data?.length ?? 0) === 0 ? (
          <EmptyState icon={<Camera className="h-6 w-6" />} title="Start your photo timeline" body="Progress photos are private to you. Take one every 2–4 weeks in the same light and pose." action={<Button onClick={() => setLogOpen(true)}>Add first photo</Button>} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {photos.data!.length >= 2 ? (
              <section className="card p-5">
                <p className="eyebrow mb-3">Before / after</p>
                <BeforeAfter before={photos.data![0]} after={photos.data![photos.data!.length - 1]} />
              </section>
            ) : (
              <section className="card flex items-center justify-center p-8 text-center text-sm text-muted">Add one more photo to unlock the before/after slider.</section>
            )}
            <section className="card p-5">
              <p className="eyebrow mb-3">Timeline</p>
              <div className="grid grid-cols-3 gap-2">
                {photos.data!.map((p) => (
                  <figure key={p._id} className="overflow-hidden rounded-lg bg-surface-2">
                    <img src={p.photoUrl} alt={`Progress photo ${new Date(p.date).toLocaleDateString()}`} className="aspect-[3/4] w-full object-cover" loading="lazy" />
                    <figcaption className="num p-1.5 text-center text-2xs text-muted">{new Date(p.date).toLocaleDateString()}{p.weightKg ? ` · ${weight(p.weightKg, units)}` : ''}</figcaption>
                  </figure>
                ))}
              </div>
            </section>
          </div>
        )
      )}
      <LogMetricSheet open={logOpen} onClose={() => setLogOpen(false)} />
    </div>
  );
}
