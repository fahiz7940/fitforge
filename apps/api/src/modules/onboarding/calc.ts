import { ACTIVITY_FACTORS, type OnboardingData } from '@fitforge/shared';

/**
 * Energy & macro targets. Computed deterministically on the server (never by the AI).
 *  - BMR: Mifflin-St Jeor. "other" uses the midpoint of the male/female constants.
 *  - TDEE: BMR x activity factor.
 *  - Goal adjustment by physique goal, clamped for safety (minors, weekly-rate cap, calorie floors).
 */
export const GOAL_ADJUSTMENT: Record<string, number> = {
  lean_toned: -0.15,
  athletic_vtaper: -0.1,
  muscular_bulk: 0.1,
  shredded_cut: -0.2,
  strength_power: 0.05,
  calisthenics: -0.05,
  glute_focused: 0,
  slim_fit: -0.15,
};

export const CALORIE_FLOOR = { male: 1500, female: 1200, other: 1350 } as const;

export interface Targets {
  bmr: number;
  tdee: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
  adjustmentPct: number;
  weeklyChangeKg: number;
}

export function bmrMifflin(sex: 'male' | 'female' | 'other', weightKg: number, heightCm: number, age: number): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const c = sex === 'male' ? 5 : sex === 'female' ? -161 : -78;
  return base + c;
}

export function computeTargets(d: Pick<OnboardingData, 'goal' | 'body' | 'lifestyle' | 'nutrition'>): Targets {
  const { body, lifestyle, goal, nutrition } = d;
  const bmr = bmrMifflin(body.sex, body.weightKg, body.heightCm, body.age);
  const tdee = bmr * ACTIVITY_FACTORS[lifestyle.activity];

  let adj = GOAL_ADJUSTMENT[goal.goalPhysique] ?? 0;
  // Direction sanity: if user wants to gain weight but picked a cutting goal (or vice versa), recomp instead.
  const wantsGain = body.targetKg > body.weightKg + 1;
  const wantsLoss = body.targetKg < body.weightKg - 1;
  if (adj < 0 && wantsGain) adj = 0;
  if (adj > 0 && wantsLoss) adj = 0;
  // Minors: no deficits, and only a modest surplus.
  if (body.age < 18) adj = Math.min(Math.max(adj, 0), 0.05);
  // Underweight (BMI < 18.5): never prescribe a deficit.
  const bmi = body.weightKg / (body.heightCm / 100) ** 2;
  if (bmi < 18.5) adj = Math.max(adj, 0.05);

  let kcal = tdee * (1 + adj);
  // Cap weekly loss at 1% bodyweight/week (~7700 kcal per kg) and gain at 0.5%.
  const maxDailyDeficit = (body.weightKg * 0.01 * 7700) / 7;
  const maxDailySurplus = (body.weightKg * 0.005 * 7700) / 7;
  kcal = Math.max(kcal, tdee - maxDailyDeficit);
  kcal = Math.min(kcal, tdee + maxDailySurplus);
  // Absolute floors.
  const floor = Math.max(CALORIE_FLOOR[body.sex], Math.round(bmr * 0.95));
  kcal = Math.max(kcal, floor);
  kcal = Math.round(kcal / 10) * 10;

  // Protein by goal (g/kg), using target weight when cutting so heavy users aren't over-prescribed.
  const refWeight = adj < 0 ? Math.min(body.weightKg, Math.max(body.targetKg, body.weightKg * 0.85)) : body.weightKg;
  const proteinPerKg = adj <= -0.15 ? 2.2 : goal.goalPhysique === 'strength_power' || goal.goalPhysique === 'muscular_bulk' ? 2.0 : 1.8;
  let protein = Math.round(refWeight * proteinPerKg);
  const keto = nutrition.diet === 'keto';
  const fatPct = keto ? 0.7 : 0.27;
  let fat = Math.round((kcal * fatPct) / 9);
  let carbs = Math.round((kcal - protein * 4 - fat * 9) / 4);
  if (keto) {
    carbs = Math.min(carbs, 30);
    protein = Math.round((kcal - fat * 9 - carbs * 4) / 4);
  }
  if (carbs < 50 && !keto) {
    // Keep a sane minimum of carbs for training; trim fat first.
    const need = 50 - carbs;
    fat = Math.max(Math.round((kcal * 0.2) / 9), fat - Math.ceil((need * 4) / 9));
    carbs = Math.round((kcal - protein * 4 - fat * 9) / 4);
  }

  const activeBonus = ['active', 'very_active'].includes(lifestyle.activity) ? 500 : 0;
  const waterMl = Math.round((body.weightKg * 35 + activeBonus) / 250) * 250;
  const weeklyChangeKg = Math.round((((kcal - tdee) * 7) / 7700) * 100) / 100;

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    kcal,
    protein,
    carbs: Math.max(0, carbs),
    fat,
    waterMl,
    adjustmentPct: Math.round(((kcal - tdee) / tdee) * 100),
    weeklyChangeKg,
  };
}
