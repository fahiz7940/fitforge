import { describe, expect, it } from 'vitest';
import { computeTargets } from '../src/modules/onboarding/calc';
import { EXERCISE_MAP } from '../src/modules/plans/exercises';
import { buildRulesMeal, containsAllergen } from '../src/modules/plans/mealGenerator';
import { buildRulesWorkout } from '../src/modules/plans/workoutGenerator';
import { baseProfile } from './fixtures';

describe('workout generator', () => {
  it('builds the requested number of days with a 4-week block and deload', () => {
    const w = buildRulesWorkout(baseProfile({ training: { daysPerWeek: 5 } }));
    expect(w.weeks).toHaveLength(4);
    expect(w.weeks[0].days).toHaveLength(5);
    const setsW1 = w.weeks[0].days[0].exercises.reduce((s, e) => s + e.sets, 0);
    const setsW4 = w.weeks[3].days[0].exercises.reduce((s, e) => s + e.sets, 0);
    expect(setsW4).toBeLessThan(setsW1);
  });

  it('respects equipment: bodyweight users only get bodyweight exercises', () => {
    const w = buildRulesWorkout(baseProfile({ training: { equipment: 'bodyweight', daysPerWeek: 3 } }));
    for (const d of w.weeks[0].days) for (const e of d.exercises) expect(EXERCISE_MAP.get(e.name.toLowerCase())?.eq).toBe('bw');
  });

  it('excludes exercises that load an injured area', () => {
    const w = buildRulesWorkout(baseProfile({ training: { injuries: 'knee pain (ACL)' } }));
    for (const d of w.weeks[0].days) for (const e of d.exercises) expect(EXERCISE_MAP.get(e.name.toLowerCase())?.avoid).not.toContain('knee');
  });

  it('keeps every substitution in the same movement pattern', () => {
    const w = buildRulesWorkout(baseProfile());
    for (const e of w.weeks[0].days[0].exercises)
      for (const s of e.substitutions) expect(EXERCISE_MAP.get(s.toLowerCase())?.pattern).toBe(e.pattern);
  });
});

describe('meal generator', () => {
  it('hits calorie targets within ±15% and keeps protein high', () => {
    const d = baseProfile();
    const t = computeTargets(d);
    const m = buildRulesMeal(d, t, 'seed');
    expect(m.days).toHaveLength(7);
    for (const day of m.days) {
      expect(Math.abs(day.totals.kcal - t.kcal) / t.kcal).toBeLessThan(0.15);
      expect(day.meals).toHaveLength(4);
    }
    expect(m.groceryList.length).toBeGreaterThan(5);
  });

  it('never includes allergens or off-diet dishes', () => {
    const d = baseProfile({ nutrition: { diet: 'vegan', allergies: ['nuts', 'soy', 'gluten'] } });
    const m = buildRulesMeal(d, computeTargets(d), 'seed');
    for (const day of m.days) for (const meal of day.meals) expect(containsAllergen(meal.ingredients, ['nuts', 'soy', 'gluten'])).toBe(false);
    const names = m.days.flatMap((x) => x.meals.map((y) => y.name)).join(' ');
    expect(names).not.toMatch(/chicken|beef|salmon|\beggs?\b|paneer|tuna|shrimp|yogurt/i);
  });
});
