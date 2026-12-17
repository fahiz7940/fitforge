import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Info, ShieldAlert, Sparkles } from 'lucide-react';
import {
  ACTIVITY_LEVELS, ALLERGIES, BUDGETS, CUISINES, DIETS, EQUIPMENT, EXPERIENCE, GOAL_PHYSIQUES, LABELS, ONBOARDING_STEPS, SEXES,
  SOMATOTYPES, SPLITS, STRESS_LEVELS, stepSchemas, type OnboardingStep,
} from '@fitforge/shared';
import { api, apiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cmToFtIn, cx, ftInToCm, kgToLb, lbToKg } from '@/lib/format';
import { celebrate } from '@/lib/fx';
import { Button } from '@/components/ui/Button';
import { Chip, ChoiceCard, Segmented } from '@/components/ui/Controls';
import { Input, Textarea } from '@/components/ui/Field';
import { Logo } from '@/components/ui/Logo';
import { Ring } from '@/components/ui/Ring';
import { PageLoader } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';

type Draft = Record<OnboardingStep, Record<string, unknown>>;
type Errors = Record<string, string>;

const GOAL_EMOJI: Record<string, string> = {
  lean_toned: '🔥', athletic_vtaper: '🦅', muscular_bulk: '🦍', shredded_cut: '⚡', strength_power: '🏋️', calisthenics: '🤸', glute_focused: '🍑', slim_fit: '🌿',
};

const DEFAULTS: Draft = {
  goal: {},
  body: { sex: 'female', somatotype: 'not_sure', units: 'metric' },
  training: { experience: 'beginner', daysPerWeek: 3, sessionMin: 45, equipment: 'gym', injuries: '', split: 'auto', timelineWeeks: 12 },
  nutrition: { diet: 'non_veg', allergies: [], cuisines: [], mealsPerDay: 3, budget: 'medium', cookMin: 30 },
  lifestyle: { sleepH: 7, activity: 'light', stress: 'medium', waterL: 2 },
};

const STEP_META: Record<OnboardingStep | 'review', { title: string; sub: string }> = {
  goal: { title: 'What physique are you building?', sub: 'Pick the look and performance you want. You can change it later.' },
  body: { title: 'Your body profile', sub: 'We use this to calculate your calories and macros precisely.' },
  training: { title: 'How do you train?', sub: 'Your plan will fit your schedule, equipment and any limitations.' },
  nutrition: { title: 'How do you eat?', sub: 'Meals will match your diet, allergies, taste and budget.' },
  lifestyle: { title: 'Your lifestyle', sub: 'Recovery is half the game. This tunes training volume and targets.' },
  review: { title: 'Review your profile', sub: 'Double-check, then we’ll forge your plan.' },
};

function Options<T extends string>({ value, onChange, options, cols = 'sm:grid-cols-3' }: { value: unknown; onChange: (v: T) => void; options: readonly T[]; cols?: string }) {
  return (
    <div className={cx('grid grid-cols-2 gap-2', cols)}>
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={value === o}
          onClick={() => onChange(o)}
          className={cx('rounded-lg px-3 py-3 text-sm font-medium transition-all active:scale-[0.98]', value === o ? 'bg-volt text-volt-fg shadow-glow' : 'bg-surface-2 hairline hover:bg-surface-3')}
        >
          {LABELS[o] ?? o}
        </button>
      ))}
    </div>
  );
}

function Q({ label, error, children, hint }: { label: string; error?: string; children: ReactNode; hint?: string }) {
  return (
    <fieldset className="space-y-2.5">
      <legend className="mb-2.5 text-sm font-semibold">{label}</legend>
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </fieldset>
  );
}

function Slider({ value, min, max, step = 1, onChange, suffix, label }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; suffix: string; label: string }) {
  return (
    <div className="flex items-center gap-4">
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-2 flex-1 cursor-pointer appearance-none rounded-full bg-surface-3 accent-[rgb(var(--volt))]" />
      <span className="num w-20 rounded-lg bg-surface-2 px-2 py-1.5 text-center text-sm font-bold">{value}{suffix}</span>
    </div>
  );
}

const GEN_STEPS = ['Calculating your calories with Mifflin-St Jeor', 'Choosing exercises for your equipment', 'Building your 4-week progression', 'Balancing macros across your meals', 'Writing your grocery list'];

function Generating({ done }: { done: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => Math.min(GEN_STEPS.length, x + 1)), 900);
    return () => clearInterval(t);
  }, []);
  const progress = done ? 1 : Math.min(0.92, i / GEN_STEPS.length);
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-bg px-6 text-center">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/3 h-96 w-96 -translate-x-1/2 rounded-full bg-volt/20 blur-[120px]" />
      </div>
      <div className="relative">
        <Ring value={progress} size={200} stroke={14}>
          <Sparkles className="h-8 w-8 text-volt-ink" />
          <span className="num mt-1 text-2xl font-bold">{Math.round(progress * 100)}%</span>
        </Ring>
      </div>
      <h1 className="relative mt-8 text-3xl font-bold">Forging your plan…</h1>
      <ul className="relative mt-6 space-y-2 text-left text-sm">
        {GEN_STEPS.map((s, k) => (
          <motion.li key={s} initial={{ opacity: 0, x: -8 }} animate={{ opacity: k <= i ? 1 : 0.35, x: 0 }} transition={{ delay: k * 0.05 }} className="flex items-center gap-2">
            <span className={cx('flex h-5 w-5 items-center justify-center rounded-full', k < i || done ? 'bg-volt text-volt-fg' : 'bg-surface-3')}>{(k < i || done) && <Check className="h-3 w-3" />}</span>
            {s}
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

export default function OnboardingPage() {
  const nav = useNavigate();
  const patchUser = useAuth((s) => s.patchUser);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [draft, setDraft] = useState<Draft>(DEFAULTS);
  const [errors, setErrors] = useState<Errors>({});
  const [generating, setGenerating] = useState(false);
  const [genDone, setGenDone] = useState(false);
  const steps = [...ONBOARDING_STEPS, 'review'] as const;
  const key = steps[step];

  const saved = useQuery({ queryKey: ['onboarding'], queryFn: async () => (await api.get('/onboarding')).data as { profile: Record<string, unknown> | null; disclaimer: string } });

  // Resume from saved progress.
  useEffect(() => {
    const p = saved.data?.profile;
    if (!p) return;
    setDraft((d) => {
      const next = { ...d };
      for (const s of ONBOARDING_STEPS) if (p[s]) next[s] = { ...d[s], ...(p[s] as object) };
      return next;
    });
    setStep(Math.min(Number(p.step ?? 0), ONBOARDING_STEPS.length));
  }, [saved.data]);

  const units = (draft.body.units as string) ?? 'metric';
  const set = (s: OnboardingStep, patch: Record<string, unknown>) => {
    setDraft((d) => ({ ...d, [s]: { ...d[s], ...patch } }));
    setErrors((e) => {
      const n = { ...e };
      for (const k of Object.keys(patch)) delete n[k];
      return n;
    });
  };

  const saveStep = useMutation({ mutationFn: (s: OnboardingStep) => api.put(`/onboarding/${s}`, draft[s]) });
  const preview = useQuery({
    queryKey: ['onboarding-preview', draft],
    queryFn: async () => (await api.get('/onboarding/preview')).data as { targets: Record<string, number>; riskFlags: { code: string; severity: string; message: string }[]; disclaimer: string },
    enabled: key === 'review',
  });

  async function next() {
    if (key === 'review') return finish();
    const parsed = stepSchemas[key].safeParse(draft[key]);
    if (!parsed.success) {
      const fe: Errors = {};
      for (const [k, v] of Object.entries(parsed.error.flatten().fieldErrors)) if (v?.[0]) fe[k] = v[0];
      if (key === 'goal' && !draft.goal.goalPhysique) fe.goalPhysique = 'Pick a goal to continue';
      setErrors(fe);
      toast.error('Almost there', Object.values(fe)[0] ?? 'Please complete the highlighted fields.');
      // Bring the first error into view so the user knows what's missing.
      setTimeout(() => document.querySelector('[role="alert"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      return;
    }
    try {
      await saveStep.mutateAsync(key);
      setDir(1);
      setStep((s) => s + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      toast.error('Couldn’t save this step', apiError(e).message);
    }
  }

  async function finish() {
    setGenerating(true);
    try {
      const minDelay = new Promise((r) => setTimeout(r, 4600));
      await api.post('/onboarding/complete');
      await Promise.all([api.post('/plans/generate', { kinds: ['workout', 'meal'] }), minDelay]);
      setGenDone(true);
      patchUser({ onboardingCompleted: true, goalPhysique: String(draft.goal.goalPhysique) });
      celebrate('big');
      setTimeout(() => nav('/app/plans?welcome=1', { replace: true }), 900);
    } catch (e) {
      setGenerating(false);
      toast.error('Plan generation failed', apiError(e).message);
    }
  }

  const reviewRows = useMemo(() => {
    const b = draft.body;
    const t = draft.training;
    const n = draft.nutrition;
    const l = draft.lifestyle;
    const g = GOAL_PHYSIQUES.find((x) => x.id === draft.goal.goalPhysique);
    return [
      { step: 0, label: 'Goal', value: g ? `${GOAL_EMOJI[g.id]} ${g.label}` : '—' },
      { step: 1, label: 'Body', value: `${b.age ?? '—'} y · ${LABELS[b.sex as string]} · ${b.heightCm ?? '—'} cm · ${b.weightKg ?? '—'} → ${b.targetKg ?? '—'} kg` },
      { step: 2, label: 'Training', value: `${LABELS[t.experience as string]} · ${t.daysPerWeek}×/week · ${t.sessionMin} min · ${LABELS[t.equipment as string]}${t.injuries ? ` · ⚠ ${t.injuries}` : ''}` },
      { step: 3, label: 'Nutrition', value: `${LABELS[n.diet as string]} · ${n.mealsPerDay} meals · ${(n.cuisines as string[]).map((c) => LABELS[c]).join(', ')}${(n.allergies as string[]).length ? ` · no ${(n.allergies as string[]).map((a) => LABELS[a].toLowerCase()).join(', ')}` : ''}` },
      { step: 4, label: 'Lifestyle', value: `${l.sleepH} h sleep · ${LABELS[l.activity as string]} · ${LABELS[l.stress as string]} stress` },
    ];
  }, [draft]);

  if (saved.isLoading) return <div className="min-h-dvh bg-bg"><PageLoader label="Loading your progress" /></div>;
  if (generating) return <Generating done={genDone} />;

  const ft = cmToFtIn(Number(draft.body.heightCm) || 170);
  const meta = STEP_META[key];

  return (
    <div className="min-h-dvh bg-bg">
      <header className="glass sticky top-0 z-nav border-x-0 border-t-0">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-4 px-4">
          <Logo size="sm" />
          <div className="flex flex-1 items-center gap-3 sm:max-w-xs">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={steps.length} aria-label="Onboarding progress">
              <motion.div className="h-full rounded-full bg-grad-volt" animate={{ width: `${((step + 1) / steps.length) * 100}%` }} transition={{ ease: [0.16, 1, 0.3, 1], duration: 0.6 }} />
            </div>
            <span className="num text-xs text-muted">{step + 1}/{steps.length}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-36 pt-8">
        {/* Enter-only transition: an exit/"wait" transition can stall when steps change quickly and leave the page blank. */}
        <motion.section key={key} initial={{ opacity: 0, x: dir * 32 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}>
            <p className="eyebrow mb-2">Step {step + 1}</p>
            <h1 className="text-3xl font-bold sm:text-4xl">{meta.title}</h1>
            <p className="mt-2 text-muted">{meta.sub}</p>

            <div className="mt-8 space-y-8">
              {key === 'goal' && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {GOAL_PHYSIQUES.map((g) => (
                      <ChoiceCard key={g.id} selected={draft.goal.goalPhysique === g.id} onClick={() => set('goal', { goalPhysique: g.id })} icon={GOAL_EMOJI[g.id]} title={g.label} body={g.blurb} meta={g.style} />
                    ))}
                  </div>
                  {errors.goalPhysique && <p role="alert" className="text-sm text-danger">{errors.goalPhysique}</p>}
                </>
              )}

              {key === 'body' && (
                <>
                  <div className="flex justify-end">
                    <Segmented id="units" size="sm" value={units as 'metric' | 'imperial'} onChange={(v) => set('body', { units: v })} options={[{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial' }]} />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input label="Age" type="number" inputMode="numeric" value={String(draft.body.age ?? '')} onChange={(e) => set('body', { age: e.target.value ? Number(e.target.value) : undefined })} error={errors.age} placeholder="28" />
                    {units === 'metric' ? (
                      <Input label="Height (cm)" type="number" inputMode="decimal" value={String(draft.body.heightCm ?? '')} onChange={(e) => set('body', { heightCm: e.target.value ? Number(e.target.value) : undefined })} error={errors.heightCm} placeholder="172" />
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <Input label="Height (ft)" type="number" value={draft.body.heightCm ? String(ft.ft) : ''} onChange={(e) => set('body', { heightCm: ftInToCm(Number(e.target.value), ft.inch) })} error={errors.heightCm} placeholder="5" />
                        <Input label="(in)" type="number" value={draft.body.heightCm ? String(ft.inch) : ''} onChange={(e) => set('body', { heightCm: ftInToCm(ft.ft || 5, Number(e.target.value)) })} placeholder="8" />
                      </div>
                    )}
                    {(['weightKg', 'targetKg'] as const).map((f) => (
                      <Input
                        key={f}
                        label={`${f === 'weightKg' ? 'Current weight' : 'Target weight'} (${units === 'metric' ? 'kg' : 'lb'})`}
                        type="number"
                        inputMode="decimal"
                        value={draft.body[f] ? String(units === 'metric' ? draft.body[f] : kgToLb(Number(draft.body[f]))) : ''}
                        onChange={(e) => set('body', { [f]: e.target.value ? (units === 'metric' ? Number(e.target.value) : lbToKg(Number(e.target.value))) : undefined })}
                        error={errors[f]}
                        placeholder={units === 'metric' ? '70' : '154'}
                      />
                    ))}
                    <Input label="Body fat % (optional)" type="number" inputMode="decimal" value={String(draft.body.bodyFat ?? '')} onChange={(e) => set('body', { bodyFat: e.target.value ? Number(e.target.value) : null })} error={errors.bodyFat} placeholder="Not sure? Skip it" />
                  </div>
                  <Q label="Sex (used for the calorie formula)" error={errors.sex}>
                    <Options value={draft.body.sex} onChange={(v) => set('body', { sex: v })} options={SEXES} />
                  </Q>
                  <Q label="Body type" hint="Not sure is totally fine. It only nudges carb distribution." error={errors.somatotype}>
                    <Options value={draft.body.somatotype} onChange={(v) => set('body', { somatotype: v })} options={SOMATOTYPES} cols="sm:grid-cols-4" />
                  </Q>
                </>
              )}

              {key === 'training' && (
                <>
                  <Q label="Experience level"><Options value={draft.training.experience} onChange={(v) => set('training', { experience: v })} options={EXPERIENCE} /></Q>
                  <Q label="Days per week" error={errors.daysPerWeek}><Slider label="Days per week" value={Number(draft.training.daysPerWeek)} min={2} max={6} onChange={(v) => set('training', { daysPerWeek: v })} suffix=" days" /></Q>
                  <Q label="Session length"><Slider label="Session length" value={Number(draft.training.sessionMin)} min={20} max={120} step={5} onChange={(v) => set('training', { sessionMin: v })} suffix=" min" /></Q>
                  <Q label="Equipment"><Options value={draft.training.equipment} onChange={(v) => set('training', { equipment: v })} options={EQUIPMENT} cols="sm:grid-cols-4" /></Q>
                  <Q label="Preferred split"><Options value={draft.training.split} onChange={(v) => set('training', { split: v })} options={SPLITS} /></Q>
                  <Q label="Target timeline"><Slider label="Timeline" value={Number(draft.training.timelineWeeks)} min={4} max={52} onChange={(v) => set('training', { timelineWeeks: v })} suffix=" wks" /></Q>
                  <Textarea label="Injuries or limitations (optional)" placeholder="e.g. left knee pain on deep squats, old shoulder injury" value={String(draft.training.injuries ?? '')} onChange={(e) => set('training', { injuries: e.target.value })} hint="We’ll exclude exercises that load these areas." maxLength={300} />
                </>
              )}

              {key === 'nutrition' && (
                <>
                  <Q label="Diet type"><Options value={draft.nutrition.diet} onChange={(v) => set('nutrition', { diet: v })} options={DIETS} cols="sm:grid-cols-4" /></Q>
                  <Q label="Allergies & intolerances" hint="Select all that apply.">
                    <div className="flex flex-wrap gap-2">
                      {ALLERGIES.map((a) => {
                        const list = draft.nutrition.allergies as string[];
                        const on = list.includes(a);
                        return <Chip key={a} active={on} onClick={() => set('nutrition', { allergies: on ? list.filter((x) => x !== a) : [...list, a] })}>{LABELS[a]}</Chip>;
                      })}
                    </div>
                  </Q>
                  <Q label="Favourite cuisines" error={errors.cuisines}>
                    <div className="flex flex-wrap gap-2">
                      {CUISINES.map((c) => {
                        const list = draft.nutrition.cuisines as string[];
                        const on = list.includes(c);
                        return <Chip key={c} active={on} onClick={() => set('nutrition', { cuisines: on ? list.filter((x) => x !== c) : [...list, c] })}>{LABELS[c]}</Chip>;
                      })}
                    </div>
                  </Q>
                  <Q label="Meals per day"><Slider label="Meals per day" value={Number(draft.nutrition.mealsPerDay)} min={2} max={6} onChange={(v) => set('nutrition', { mealsPerDay: v })} suffix=" meals" /></Q>
                  <Q label="Weekly food budget"><Options value={draft.nutrition.budget} onChange={(v) => set('nutrition', { budget: v })} options={BUDGETS} /></Q>
                  <Q label="Max cooking time per meal"><Slider label="Cooking time" value={Number(draft.nutrition.cookMin)} min={5} max={90} step={5} onChange={(v) => set('nutrition', { cookMin: v })} suffix=" min" /></Q>
                </>
              )}

              {key === 'lifestyle' && (
                <>
                  <Q label="Average sleep"><Slider label="Sleep hours" value={Number(draft.lifestyle.sleepH)} min={3} max={12} step={0.5} onChange={(v) => set('lifestyle', { sleepH: v })} suffix=" h" /></Q>
                  <Q label="Daily activity outside workouts"><Options value={draft.lifestyle.activity} onChange={(v) => set('lifestyle', { activity: v })} options={ACTIVITY_LEVELS} /></Q>
                  <Q label="Stress level"><Options value={draft.lifestyle.stress} onChange={(v) => set('lifestyle', { stress: v })} options={STRESS_LEVELS} /></Q>
                  <Q label="Water you drink now"><Slider label="Water intake" value={Number(draft.lifestyle.waterL)} min={0.5} max={6} step={0.25} onChange={(v) => set('lifestyle', { waterL: v })} suffix=" L" /></Q>
                </>
              )}

              {key === 'review' && (
                <>
                  <div className="card divide-y">
                    {reviewRows.map((r) => (
                      <div key={r.label} className="flex items-start justify-between gap-4 p-4">
                        <div className="min-w-0">
                          <p className="eyebrow">{r.label}</p>
                          <p className="mt-1 text-sm">{r.value}</p>
                        </div>
                        <button className="shrink-0 text-sm font-semibold text-volt-ink hover:underline" onClick={() => { setDir(-1); setStep(r.step); }}>Edit</button>
                      </div>
                    ))}
                  </div>
                  {preview.isLoading && <PageLoader label="Calculating targets" />}
                  {preview.error && <p className="text-sm text-danger">{apiError(preview.error).message}</p>}
                  {preview.data && (
                    <>
                      <div className="card grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
                        {[
                          ['Daily calories', `${preview.data.targets.kcal}`, 'kcal'],
                          ['Protein', `${preview.data.targets.protein}`, 'g'],
                          ['Carbs', `${preview.data.targets.carbs}`, 'g'],
                          ['Fat', `${preview.data.targets.fat}`, 'g'],
                        ].map(([l, v, u]) => (
                          <div key={l}>
                            <p className="eyebrow">{l}</p>
                            <p className="num mt-1 text-2xl font-bold">{v}<span className="ml-1 text-sm font-medium text-muted">{u}</span></p>
                          </div>
                        ))}
                        <p className="col-span-full text-xs text-muted">
                          Maintenance ≈ {preview.data.targets.tdee} kcal · Expected change {preview.data.targets.weeklyChangeKg > 0 ? '+' : ''}{preview.data.targets.weeklyChangeKg} kg/week · Water {(preview.data.targets.waterMl / 1000).toFixed(1)} L/day
                        </p>
                      </div>
                      {preview.data.riskFlags.map((f) => (
                        <div key={f.code} className={cx('flex items-start gap-3 rounded-xl p-4 text-sm', f.severity === 'warn' ? 'bg-warning/10' : 'bg-cyan/10')}>
                          {f.severity === 'warn' ? <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" /> : <Info className="mt-0.5 h-5 w-5 shrink-0 text-cyan" />}
                          <p>{f.message}</p>
                        </div>
                      ))}
                      <div className="flex items-start gap-3 rounded-xl bg-surface-2 p-4 text-xs text-muted">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                        <p>{preview.data.disclaimer}</p>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
        </motion.section>
      </main>

      <footer className="glass safe-bottom fixed inset-x-0 bottom-0 z-nav border-x-0 border-b-0">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Button variant="ghost" leftIcon={<ArrowLeft className="h-4 w-4" />} disabled={step === 0} onClick={() => { setDir(-1); setStep((s) => Math.max(0, s - 1)); }}>
            Back
          </Button>
          <Button size="lg" onClick={next} loading={saveStep.isPending} rightIcon={key === 'review' ? <Sparkles className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />} disabled={key === 'review' && !preview.data}>
            {key === 'review' ? 'Generate my plan' : 'Continue'}
          </Button>
        </div>
      </footer>
    </div>
  );
}
