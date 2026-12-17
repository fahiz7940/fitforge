import { useState } from 'react';
import { ChevronLeft, ChevronRight, Droplets, Minus, Plus, Trash2, Utensils } from 'lucide-react';
import { cx, localDay } from '@/lib/format';
import { useActivePlans, useMealLog, useSaveMealLog, type LoggedMeal } from '@/lib/queries';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, IconButton } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Bar, Ring } from '@/components/ui/Ring';
import { Sheet } from '@/components/ui/Sheet';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { toast } from '@/components/ui/Toast';

function shift(day: string, n: number) {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + n);
  return localDay(d);
}

export default function NutritionPage() {
  const [day, setDay] = useState(localDay());
  const { data, isLoading, error, refetch } = useMealLog(day);
  const save = useSaveMealLog(day);
  const plans = useActivePlans();
  const [adding, setAdding] = useState(false);
  const [custom, setCustom] = useState({ name: '', kcal: '', protein: '', carbs: '', fat: '' });
  const isToday = day === localDay();

  const meals = data?.meals ?? [];
  const water = data?.waterMl ?? 0;
  const t = data?.targets;
  const tot = meals.reduce((a, m) => ({ kcal: a.kcal + m.kcal, protein: a.protein + m.protein, carbs: a.carbs + m.carbs, fat: a.fat + m.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const waterTarget = t?.waterMl ?? 2500;
  const planDay = plans.data?.meal?.data.days[(new Date(`${day}T12:00:00`).getDay() + 6) % 7];

  const commit = (nextMeals: LoggedMeal[], nextWater = water) => save.mutate({ meals: nextMeals, waterMl: Math.max(0, nextWater) });
  const addCustom = () => {
    if (!custom.name.trim() || !custom.kcal) return toast.error('Add a name and calories');
    commit([...meals, { name: custom.name.trim(), kcal: Number(custom.kcal), protein: Number(custom.protein) || 0, carbs: Number(custom.carbs) || 0, fat: Number(custom.fat) || 0, source: 'custom' }]);
    setCustom({ name: '', kcal: '', protein: '', carbs: '', fat: '' });
    setAdding(false);
  };

  return (
    <div>
      <PageHeader eyebrow="Nutrition" title="Food & water" subtitle="Log meals from your plan in one tap, or add your own." actions={<Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add food</Button>} />
      <div className="mb-5 flex items-center justify-between rounded-xl bg-surface-1 p-2 hairline">
        <IconButton label="Previous day" onClick={() => setDay(shift(day, -1))}><ChevronLeft className="h-5 w-5" /></IconButton>
        <p className="font-semibold">{isToday ? 'Today' : new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</p>
        <IconButton label="Next day" disabled={isToday} onClick={() => setDay(shift(day, 1))}><ChevronRight className="h-5 w-5" /></IconButton>
      </div>

      {isLoading ? <Skeleton className="h-64" /> : error ? <ErrorState error={error} onRetry={refetch} /> : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <section className="card flex flex-col items-center p-6 lg:row-span-2">
            <Ring value={t ? tot.kcal / t.kcal : 0} size={180} stroke={14} label="Calories">
              <span className="num text-4xl font-bold">{t ? Math.max(0, t.kcal - tot.kcal) : tot.kcal}</span>
              <span className="text-xs text-muted">{t ? (tot.kcal > t.kcal ? 'over target' : 'kcal left') : 'kcal eaten'}</span>
            </Ring>
            <div className="mt-6 w-full space-y-3">
              {(['protein', 'carbs', 'fat'] as const).map((k) => (
                <div key={k}>
                  <div className="flex justify-between text-sm"><span className="capitalize">{k}</span><span className="num text-muted">{tot[k]} / {t?.[k] ?? '—'} g</span></div>
                  <Bar value={t ? tot[k] / t[k] : 0} className="mt-1.5" color={k === 'protein' ? 'bg-volt' : k === 'carbs' ? 'bg-cyan' : 'bg-violet'} />
                </div>
              ))}
            </div>
          </section>

          <section className="card p-5 lg:col-span-2">
            <div className="flex items-center justify-between">
              <p className="eyebrow flex items-center gap-2"><Droplets className="h-4 w-4 text-cyan" /> Water</p>
              <p className="num text-sm font-semibold">{(water / 1000).toFixed(2)} / {(waterTarget / 1000).toFixed(1)} L</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2" aria-label="Water glasses">
              {Array.from({ length: Math.ceil(waterTarget / 250) }, (_, i) => (
                <button key={i} aria-label={`Set water to ${((i + 1) * 250) / 1000} litres`} onClick={() => commit(meals, (i + 1) * 250 === water ? i * 250 : (i + 1) * 250)} className={cx('flex h-11 w-9 items-end justify-center rounded-b-lg rounded-t-sm border-2 transition-all', (i + 1) * 250 <= water ? 'border-cyan bg-cyan/30' : 'border-surface-3 hover:border-cyan/50')}>
                  <Droplets className={cx('mb-1 h-3.5 w-3.5', (i + 1) * 250 <= water ? 'text-cyan' : 'text-muted/40')} />
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" leftIcon={<Minus className="h-4 w-4" />} onClick={() => commit(meals, water - 250)} disabled={water <= 0}>250 ml</Button>
              <Button size="sm" variant="secondary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => commit(meals, water + 250)}>250 ml</Button>
              <Button size="sm" variant="secondary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => commit(meals, water + 500)}>500 ml</Button>
            </div>
          </section>

          <section className="card p-5 lg:col-span-2">
            <p className="eyebrow mb-3">Logged meals</p>
            {meals.length === 0 ? (
              <div className="flex flex-col items-center py-6 text-center text-sm text-muted"><Utensils className="mb-2 h-6 w-6" />Nothing logged yet{isToday ? ' today' : ''}.</div>
            ) : (
              <ul className="divide-y">
                {meals.map((m, i) => (
                  <li key={`${m.name}-${i}`} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{m.name}</p>
                      <p className="num text-xs text-muted">{m.kcal} kcal · P{m.protein} C{m.carbs} F{m.fat}</p>
                    </div>
                    <IconButton size="sm" label={`Remove ${m.name}`} onClick={() => commit(meals.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4 text-muted" /></IconButton>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {planDay && (
            <section className="card p-5 lg:col-span-3">
              <p className="eyebrow mb-3">From your plan · {planDay.label}</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {planDay.meals.map((m) => {
                  const logged = meals.some((x) => x.name === m.name);
                  return (
                    <button key={m.name} disabled={logged} onClick={() => commit([...meals, { name: m.name, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat, source: 'plan' }])} className={cx('rounded-xl p-3 text-left transition-all hairline', logged ? 'bg-volt/10 opacity-70' : 'bg-surface-2 hover:bg-surface-3')}>
                      <p className="eyebrow">{m.slot}</p>
                      <p className="mt-1 text-sm font-semibold">{m.name}</p>
                      <p className="num mt-1 text-xs text-muted">{m.kcal} kcal · P{m.protein}</p>
                      <p className="mt-2 text-xs font-semibold text-volt-ink">{logged ? '✓ Logged' : '+ Log it'}</p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      <Sheet open={adding} onClose={() => setAdding(false)} title="Add food" footer={<Button block loading={save.isPending} onClick={addCustom}>Add to log</Button>}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Input label="Food" placeholder="e.g. Chicken wrap" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} data-autofocus /></div>
          <Input label="Calories" type="number" inputMode="numeric" value={custom.kcal} onChange={(e) => setCustom({ ...custom, kcal: e.target.value })} />
          <Input label="Protein (g)" type="number" inputMode="numeric" value={custom.protein} onChange={(e) => setCustom({ ...custom, protein: e.target.value })} />
          <Input label="Carbs (g)" type="number" inputMode="numeric" value={custom.carbs} onChange={(e) => setCustom({ ...custom, carbs: e.target.value })} />
          <Input label="Fat (g)" type="number" inputMode="numeric" value={custom.fat} onChange={(e) => setCustom({ ...custom, fat: e.target.value })} />
        </div>
      </Sheet>
    </div>
  );
}
