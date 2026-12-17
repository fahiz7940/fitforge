import type { OnboardingData } from '@fitforge/shared';
import type { Targets } from '../onboarding/calc';
import { DISHES, dietAllows, type Dish } from './dishes';
import type { AIMealPlan, MealDay, MealItem, MealPlanData } from './types';

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Slot layout and share of daily calories for each meals-per-day option. */
const LAYOUTS: Record<number, { slot: string; key: 'b' | 'l' | 'd' | 's'; share: number }[]> = {
  2: [{ slot: 'Lunch', key: 'l', share: 0.5 }, { slot: 'Dinner', key: 'd', share: 0.5 }],
  3: [{ slot: 'Breakfast', key: 'b', share: 0.3 }, { slot: 'Lunch', key: 'l', share: 0.35 }, { slot: 'Dinner', key: 'd', share: 0.35 }],
  4: [{ slot: 'Breakfast', key: 'b', share: 0.25 }, { slot: 'Lunch', key: 'l', share: 0.3 }, { slot: 'Snack', key: 's', share: 0.15 }, { slot: 'Dinner', key: 'd', share: 0.3 }],
  5: [{ slot: 'Breakfast', key: 'b', share: 0.22 }, { slot: 'Snack', key: 's', share: 0.1 }, { slot: 'Lunch', key: 'l', share: 0.28 }, { slot: 'Snack', key: 's', share: 0.12 }, { slot: 'Dinner', key: 'd', share: 0.28 }],
  6: [{ slot: 'Breakfast', key: 'b', share: 0.2 }, { slot: 'Snack', key: 's', share: 0.1 }, { slot: 'Lunch', key: 'l', share: 0.25 }, { slot: 'Snack', key: 's', share: 0.1 }, { slot: 'Dinner', key: 'd', share: 0.25 }, { slot: 'Evening', key: 's', share: 0.1 }],
};

const ALLERGEN_WORDS: Record<string, RegExp> = {
  nuts: /nut|almond|cashew|peanut|walnut|pistachio|pecan|hazelnut/i,
  dairy: /milk|cheese|yogurt|yoghurt|paneer|butter|cream|whey|ghee|feta|parmesan|cheddar|raita/i,
  gluten: /wheat|bread|pasta|roti|pita|bagel|bulgur|freekeh|noodle|flour tortilla|granola|barley|couscous|seitan/i,
  eggs: /\begg/i,
  soy: /soy|tofu|tempeh|edamame|miso|teriyaki/i,
  shellfish: /shrimp|prawn|crab|lobster|shellfish|mussel|clam/i,
};

/** True if any ingredient name looks like one of the user's allergens (used to validate AI output). */
export function containsAllergen(items: { item: string }[], allergies: string[]): boolean {
  return items.some((i) => allergies.some((a) => ALLERGEN_WORDS[a]?.test(i.item)));
}

function seededShuffle<T>(arr: T[], seed: string): T[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    const j = Math.abs(h) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function candidates(d: OnboardingData, key: string): Dish[] {
  const n = d.nutrition;
  let list = DISHES.filter((x) => x.slots.includes(key) && dietAllows(n.diet, x) && !x.allergens.some((a) => n.allergies.includes(a as never)));
  if (n.diet === 'keto') {
    const keto = list.filter((x) => x.keto);
    list = keto.length ? keto : list.filter((x) => x.carbs <= 20);
  }
  if (n.budget === 'low') {
    const cheap = list.filter((x) => x.cost !== 'high');
    if (cheap.length) list = cheap;
  }
  const quick = list.filter((x) => x.prepMin <= n.cookMin + 10);
  if (quick.length >= 2) list = quick;
  // Preferred cuisines first, then the rest for variety.
  const pref = list.filter((x) => n.cuisines.includes(x.cuisine as never));
  const rest = list.filter((x) => !n.cuisines.includes(x.cuisine as never));
  return [...pref, ...rest];
}

const round = (n: number, step = 1) => Math.round(n / step) * step;

function scaleDish(dish: Dish, slot: string, kcalBudget: number, swaps: Dish[]): MealItem {
  const f = Math.min(2.2, Math.max(0.6, round(kcalBudget / dish.kcal, 0.05)));
  return {
    slot,
    name: dish.name,
    kcal: round(dish.kcal * f),
    protein: round(dish.protein * f),
    carbs: round(dish.carbs * f),
    fat: round(dish.fat * f),
    prepMin: dish.prepMin,
    ingredients: dish.ingredients.map((i) => ({
      item: i.item,
      unit: i.unit,
      qty: ['pc', 'slice'].includes(i.unit) ? Math.max(0.5, round(i.qty * f, 0.5)) : round(i.qty * f, 5) || round(i.qty * f, 1),
    })),
    swaps: swaps.filter((s) => s.name !== dish.name).slice(0, 2).map((s) => ({ name: s.name, kcal: round(kcalBudget) })),
  };
}

export function totals(meals: MealItem[]) {
  return meals.reduce(
    (t, m) => ({ kcal: t.kcal + m.kcal, protein: t.protein + m.protein, carbs: t.carbs + m.carbs, fat: t.fat + m.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

/** Builds one day. `offset` rotates choices so regenerated days differ. */
export function buildMealDay(d: OnboardingData, t: Targets, dayIndex: number, seed: string, offset = 0): MealDay {
  const layout = LAYOUTS[d.nutrition.mealsPerDay] ?? LAYOUTS[3];
  const usedToday = new Set<string>();
  const meals: MealItem[] = layout.map((slot, si) => {
    const pool = seededShuffle(candidates(d, slot.key), `${seed}:${slot.key}`);
    if (!pool.length) {
      return { slot: slot.slot, name: 'Balanced plate (protein + carb + veg)', kcal: round(t.kcal * slot.share), protein: round(t.protein * slot.share), carbs: round(t.carbs * slot.share), fat: round(t.fat * slot.share), prepMin: 20, ingredients: [], swaps: [] };
    }
    let pickIdx = (dayIndex + si * 3 + offset) % pool.length;
    for (let i = 0; i < pool.length && usedToday.has(pool[pickIdx].name); i++) pickIdx = (pickIdx + 1) % pool.length;
    const dish = pool[pickIdx];
    usedToday.add(dish.name);
    const swaps = [pool[(pickIdx + 1) % pool.length], pool[(pickIdx + 2) % pool.length]];
    return scaleDish(dish, slot.slot, t.kcal * slot.share, swaps);
  });
  return { day: dayIndex + 1, label: DAY_LABELS[dayIndex], meals, totals: totals(meals) };
}

/** Replaces a single meal with the named swap (or the next candidate). */
export function swapMeal(d: OnboardingData, t: Targets, current: MealItem, swapName?: string): MealItem {
  const layout = LAYOUTS[d.nutrition.mealsPerDay] ?? LAYOUTS[3];
  const slotDef = layout.find((s) => s.slot === current.slot) ?? layout[0];
  const pool = candidates(d, slotDef.key);
  const target = swapName ? pool.find((x) => x.name === swapName) : pool.find((x) => x.name !== current.name);
  if (!target) return current;
  const others = pool.filter((x) => x.name !== target.name);
  return scaleDish(target, current.slot, t.kcal * slotDef.share, [DISHES.find((x) => x.name === current.name) ?? others[0], ...others].filter(Boolean) as Dish[]);
}

export function groceryList(days: MealDay[]) {
  const map = new Map<string, { item: string; qty: number; unit: string }>();
  for (const day of days)
    for (const m of day.meals)
      for (const i of m.ingredients) {
        const k = `${i.item.toLowerCase()}|${i.unit}`;
        const cur = map.get(k);
        if (cur) cur.qty = round(cur.qty + i.qty, i.unit === 'pc' || i.unit === 'slice' ? 0.5 : 5);
        else map.set(k, { ...i });
      }
  return [...map.values()].sort((a, b) => a.item.localeCompare(b.item));
}

export function buildRulesMeal(d: OnboardingData, t: Targets, seed: string): MealPlanData {
  const days = Array.from({ length: 7 }, (_, i) => buildMealDay(d, t, i, seed));
  return {
    name: `${t.kcal} kcal ${d.nutrition.diet.replace('_', '-')} plan`,
    overview: `Seven days built around ${d.nutrition.cuisines.join(', ').replace(/_/g, ' ')} flavours, ${d.nutrition.mealsPerDay} meals a day, about ${d.nutrition.cookMin} min of cooking. Portions are scaled to your targets.`,
    targets: { kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat, waterMl: t.waterMl },
    days,
    groceryList: groceryList(days),
    tips: [
      `Hit ${t.protein} g of protein daily. It matters more than perfect meal timing.`,
      'Batch-cook grains and proteins twice a week to save time.',
      `Drink about ${(t.waterMl / 1000).toFixed(1)} L of water a day, more on training days.`,
      'Swap any meal for one with similar calories. Being consistent beats being perfect.',
    ],
  };
}

/**
 * Accepts AI meals only if they respect allergies and land within ±12% of the calorie target and ≥85% of protein.
 * Days outside tolerance are rescaled proportionally; plans failing allergy checks are rejected.
 */
export function mergeAIMeal(d: OnboardingData, t: Targets, ai: AIMealPlan, seed: string): MealPlanData | null {
  const days: MealDay[] = [];
  for (let i = 0; i < 7; i++) {
    const src = ai.days[i];
    if (src.meals.some((m) => containsAllergen(m.ingredients, d.nutrition.allergies))) return null;
    let meals: MealItem[] = src.meals.map((m) => ({ ...m, swaps: [] }));
    const tot = totals(meals);
    if (Math.abs(tot.kcal - t.kcal) / t.kcal > 0.12) {
      const f = t.kcal / Math.max(1, tot.kcal);
      if (f < 0.6 || f > 1.6) return null;
      meals = meals.map((m) => ({
        ...m,
        kcal: round(m.kcal * f), protein: round(m.protein * f), carbs: round(m.carbs * f), fat: round(m.fat * f),
        ingredients: m.ingredients.map((x) => ({ ...x, qty: round(x.qty * f, 1) })),
      }));
    }
    if (totals(meals).protein < t.protein * 0.85) return null;
    const fallback = buildMealDay(d, t, i, seed);
    meals = meals.map((m, mi) => ({ ...m, swaps: fallback.meals[mi]?.swaps ?? [] }));
    days.push({ day: i + 1, label: DAY_LABELS[i], meals, totals: totals(meals) });
  }
  return {
    name: ai.name,
    overview: ai.overview,
    targets: { kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat, waterMl: t.waterMl },
    days,
    groceryList: groceryList(days),
    tips: ai.tips,
  };
}
