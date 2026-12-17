import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRightLeft, Check, ChefHat, Clock, Plus, RefreshCcw, ShoppingCart } from 'lucide-react';
import { api, apiError } from '@/lib/api';
import { cx } from '@/lib/format';
import { useMealLog, useSaveMealLog } from '@/lib/queries';
import type { MealItem, MealPlan } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Bar } from '@/components/ui/Ring';
import { Sheet } from '@/components/ui/Sheet';
import { toast } from '@/components/ui/Toast';

function Grocery({ plan, open, onClose }: { plan: MealPlan; open: boolean; onClose: () => void }) {
  const key = `ff-grocery-${plan._id}`;
  const [checked, setChecked] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '[]');
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(checked));
    } catch {
      /* ignore */
    }
  }, [checked, key]);
  const items = plan.data.groceryList;
  const copy = () => {
    const text = items.map((i) => `• ${i.item}: ${i.qty} ${i.unit}`).join('\n');
    navigator.clipboard?.writeText(text).then(() => toast.success('Grocery list copied'));
  };
  return (
    <Sheet open={open} onClose={onClose} title="Weekly grocery list" footer={<div className="flex gap-2"><Button variant="secondary" className="flex-1" onClick={() => setChecked([])}>Reset</Button><Button className="flex-1" onClick={copy}>Copy list</Button></div>}>
      <p className="mb-3 text-sm text-muted">{checked.length}/{items.length} items in the basket</p>
      <Bar value={checked.length / Math.max(1, items.length)} className="mb-4" />
      <ul className="divide-y">
        {items.map((i) => {
          const id = `${i.item}|${i.unit}`;
          const on = checked.includes(id);
          return (
            <li key={id}>
              <button onClick={() => setChecked(on ? checked.filter((x) => x !== id) : [...checked, id])} className="flex w-full items-center gap-3 py-3 text-left text-sm">
                <span className={cx('flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2', on ? 'border-volt bg-volt text-volt-fg' : 'border-surface-3')}>{on && <Check className="h-3 w-3" />}</span>
                <span className={cx('flex-1', on && 'text-muted line-through')}>{i.item}</span>
                <span className="num text-muted">{i.qty} {i.unit}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

export function MealPlanView({ plan }: { plan: MealPlan }) {
  const today = (new Date().getDay() + 6) % 7;
  const [day, setDay] = useState(today);
  const [grocery, setGrocery] = useState(false);
  const [detail, setDetail] = useState<{ meal: MealItem; index: number } | null>(null);
  const qc = useQueryClient();
  const t = plan.data.targets;
  const d = plan.data.days[day];
  const log = useMealLog();
  const saveLog = useSaveMealLog();

  const setPlan = (r: { data: MealPlan }) => qc.setQueryData(['plans', 'active'], (old: { meal: MealPlan } | undefined) => (old ? { ...old, meal: r.data } : old));
  const regenDay = useMutation({ mutationFn: () => api.post(`/plans/${plan._id}/regenerate-day`, { dayIndex: day }), onSuccess: (r) => { setPlan(r); toast.success(`New menu for ${d.label}`); }, onError: (e) => toast.error('Failed', apiError(e).message) });
  const swap = useMutation({
    mutationFn: ({ mealIndex, swapName }: { mealIndex: number; swapName?: string }) => api.post(`/plans/${plan._id}/regenerate-meal`, { dayIndex: day, mealIndex, swapName }),
    onSuccess: (r) => {
      setPlan(r);
      setDetail(null);
      toast.success('Meal swapped');
    },
    onError: (e) => toast.error('Swap failed', apiError(e).message),
  });

  const logMeal = (m: MealItem) => {
    const meals = [...(log.data?.meals ?? []), { name: m.name, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat, source: 'plan' as const }];
    saveLog.mutate({ meals, waterMl: log.data?.waterMl ?? 0 }, { onSuccess: () => toast.success(`Logged ${m.name}`) });
  };

  return (
    <div>
      <div className="card mb-5 grid grid-cols-2 gap-4 p-5 sm:grid-cols-5">
        {[['Calories', t.kcal, 'kcal'], ['Protein', t.protein, 'g'], ['Carbs', t.carbs, 'g'], ['Fat', t.fat, 'g'], ['Water', (t.waterMl / 1000).toFixed(1), 'L']].map(([l, v, u]) => (
          <div key={l as string}>
            <p className="eyebrow">{l}</p>
            <p className="num mt-1 text-xl font-bold">{v}<span className="ml-1 text-xs text-muted">{u}</span></p>
          </div>
        ))}
      </div>

      <div className="mb-4 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {plan.data.days.map((x, i) => (
          <button key={x.day} onClick={() => setDay(i)} aria-pressed={day === i} className={cx('min-w-[64px] rounded-xl px-3 py-2.5 text-center transition-all', day === i ? 'bg-volt text-volt-fg shadow-glow' : 'bg-surface-1 hairline hover:bg-surface-2')}>
            <p className="text-xs font-semibold">{x.label}</p>
            <p className="num text-2xs opacity-70">{x.totals.kcal}</p>
            {i === today && <span className="mx-auto mt-1 block h-1 w-1 rounded-full bg-current" />}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="num text-sm text-muted">{d.totals.kcal} kcal · P{d.totals.protein} · C{d.totals.carbs} · F{d.totals.fat}</p>
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" leftIcon={<RefreshCcw className="h-4 w-4" />} loading={regenDay.isPending} onClick={() => regenDay.mutate()}>New menu</Button>
          <Button size="sm" variant="secondary" leftIcon={<ShoppingCart className="h-4 w-4" />} onClick={() => setGrocery(true)}>Grocery list</Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {d.meals.map((m, i) => (
          <article key={`${m.slot}-${i}`} className="card flex flex-col p-4">
            <div className="flex items-center justify-between">
              <span className="eyebrow">{m.slot}</span>
              <span className="flex items-center gap-1 text-xs text-muted"><Clock className="h-3.5 w-3.5" />{m.prepMin} min</span>
            </div>
            <button className="mt-2 text-left font-display text-lg font-semibold leading-snug hover:text-volt-ink" onClick={() => setDetail({ meal: m, index: i })}>{m.name}</button>
            <div className="mt-3 flex flex-wrap gap-1.5 text-2xs">
              <span className="num rounded-md bg-volt/15 px-2 py-1 font-bold text-volt-ink">{m.kcal} kcal</span>
              <span className="num rounded-md bg-surface-2 px-2 py-1">P {m.protein}g</span>
              <span className="num rounded-md bg-surface-2 px-2 py-1">C {m.carbs}g</span>
              <span className="num rounded-md bg-surface-2 px-2 py-1">F {m.fat}g</span>
            </div>
            <div className="mt-auto flex gap-2 pt-4">
              <Button size="sm" variant="secondary" className="flex-1" leftIcon={<Plus className="h-4 w-4" />} onClick={() => logMeal(m)}>I ate this</Button>
              <Button size="sm" variant="ghost" aria-label="Swap meal" onClick={() => setDetail({ meal: m, index: i })}><ArrowRightLeft className="h-4 w-4" /></Button>
            </div>
          </article>
        ))}
      </div>

      <div className="card mt-6 p-5">
        <h3 className="flex items-center gap-2 font-semibold"><ChefHat className="h-5 w-5 text-volt-ink" /> Nutrition tips</h3>
        <ul className="mt-3 space-y-2 text-sm text-muted">{plan.data.tips.map((x) => <li key={x}>→ {x}</li>)}</ul>
      </div>

      <Grocery plan={plan} open={grocery} onClose={() => setGrocery(false)} />
      <Sheet open={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.meal.name}>
        {detail && (
          <>
            <p className="eyebrow mb-2">Ingredients</p>
            <ul className="divide-y text-sm">
              {detail.meal.ingredients.map((i) => (
                <li key={i.item} className="flex justify-between py-2"><span>{i.item}</span><span className="num text-muted">{i.qty} {i.unit}</span></li>
              ))}
            </ul>
            <p className="eyebrow mb-2 mt-6">Swap for</p>
            <div className="space-y-2">
              {detail.meal.swaps.map((s) => (
                <button key={s.name} disabled={swap.isPending} onClick={() => swap.mutate({ mealIndex: detail.index, swapName: s.name })} className="flex w-full items-center justify-between rounded-lg bg-surface-2 p-3.5 text-left text-sm font-medium hairline hover:bg-surface-3 disabled:opacity-50">
                  {s.name} <ArrowRightLeft className="h-4 w-4 text-volt-ink" />
                </button>
              ))}
              <Button variant="ghost" block loading={swap.isPending} onClick={() => swap.mutate({ mealIndex: detail.index })}>Surprise me</Button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}
