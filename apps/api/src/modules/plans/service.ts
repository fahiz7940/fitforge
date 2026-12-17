import crypto from 'node:crypto';
import type { Types } from 'mongoose';
import { GOAL_PHYSIQUES, LABELS, onboardingSchema, type OnboardingData } from '@fitforge/shared';
import { getAI, takeAIQuota } from '../../ai';
import { logger } from '../../config/logger';
import { badRequest, notFound } from '../../utils/AppError';
import { computeTargets, CALORIE_FLOOR, type Targets } from '../onboarding/calc';
import { Profile } from '../onboarding/model';
import { HEALTH_DISCLAIMER, injuryAvoidTags } from '../onboarding/safety';
import { BodyMetric } from '../progress/model';
import { availableExercises } from './exercises';
import { buildMealDay, buildRulesMeal, groceryList, mergeAIMeal, swapMeal, totals } from './mealGenerator';
import { Plan } from './model';
import { aiMealPlanSchema, aiWorkoutSchema, type MealPlanData, type WorkoutPlanData } from './types';
import { buildBaseWeek, buildRulesWorkout, expandWeeks, mergeAIWorkout, substitutionsFor } from './workoutGenerator';

const COACH_SYSTEM =
  'You are FitForge Coach, an evidence-based strength & nutrition coach. You are conservative with beginners, minors, injuries and aggressive goals. You never give medical diagnoses.';

async function loadProfile(userId: Types.ObjectId): Promise<{ data: OnboardingData; targets: Targets }> {
  const p = await Profile.findOne({ userId }).lean();
  const parsed = onboardingSchema.safeParse(p ?? {});
  if (!parsed.success || !p?.completedAt) throw badRequest('Complete onboarding before generating a plan');
  return { data: parsed.data, targets: computeTargets(parsed.data) };
}

function describe(d: OnboardingData, t: Targets): string {
  const goal = GOAL_PHYSIQUES.find((g) => g.id === d.goal.goalPhysique);
  return [
    `Goal physique: ${goal?.label} (${goal?.style})`,
    `Age ${d.body.age}, ${LABELS[d.body.sex]}, ${d.body.heightCm} cm, ${d.body.weightKg} kg → target ${d.body.targetKg} kg in ${d.training.timelineWeeks} weeks, somatotype ${d.body.somatotype}`,
    `Experience ${d.training.experience}, ${d.training.daysPerWeek} days/week, ${d.training.sessionMin} min sessions, equipment: ${LABELS[d.training.equipment]}, preferred split: ${LABELS[d.training.split]}`,
    `Injuries/limitations: ${d.training.injuries || 'none'}`,
    `Sleep ${d.lifestyle.sleepH} h, activity ${d.lifestyle.activity}, stress ${d.lifestyle.stress}`,
    `Diet ${LABELS[d.nutrition.diet]}, allergies: ${d.nutrition.allergies.join(', ') || 'none'}, cuisines: ${d.nutrition.cuisines.join(', ')}, ${d.nutrition.mealsPerDay} meals/day, budget ${d.nutrition.budget}, max cooking ${d.nutrition.cookMin} min`,
    `Server-computed daily targets (do not change): ${t.kcal} kcal, protein ${t.protein} g, carbs ${t.carbs} g, fat ${t.fat} g`,
  ].join('\n');
}

async function aiWorkout(userId: Types.ObjectId, d: OnboardingData, t: Targets): Promise<WorkoutPlanData | null> {
  const ai = getAI();
  if (!ai || !(await takeAIQuota(userId))) return null;
  const pool = availableExercises(d.training.equipment, injuryAvoidTags(d.training.injuries));
  try {
    const out = await ai.generateJSON({
      system: COACH_SYSTEM,
      model: 'plan',
      schema: aiWorkoutSchema,
      prompt: `Design ONE training week for this athlete.\n${describe(d, t)}\n\nRules:\n- Exactly ${d.training.daysPerWeek} days.\n- Each session must fit in ${d.training.sessionMin} minutes including rest.\n- ONLY use exercise names from this list (exact spelling): ${pool.map((e) => e.name).join('; ')}.\n- Beginners: RPE ≤ 8. Put compound lifts first.\n- reps as a string like "6-8" or "30s".\nReturn JSON: {"name": string, "overview": string, "days": [{"title": string, "focus": string, "exercises": [{"name","sets","reps","restSec","tempo","rpe","cue"}]}], "progression": [string]}`,
    });
    return mergeAIWorkout(d, out);
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'AI workout failed; using rules engine');
    return null;
  }
}

async function aiMeal(userId: Types.ObjectId, d: OnboardingData, t: Targets, seed: string): Promise<MealPlanData | null> {
  const ai = getAI();
  if (!ai || !(await takeAIQuota(userId))) return null;
  try {
    const out = await ai.generateJSON({
      system: COACH_SYSTEM,
      model: 'plan',
      maxTokens: 8000,
      schema: aiMealPlanSchema,
      prompt: `Create a 7-day meal plan.\n${describe(d, t)}\n\nRules:\n- ${d.nutrition.mealsPerDay} meals per day, each day totals within ±5% of ${t.kcal} kcal and ≥ ${t.protein} g protein.\n- Strictly respect the diet and NEVER include these allergens: ${d.nutrition.allergies.join(', ') || 'none'}.\n- Realistic, affordable dishes for the cuisines listed; prep time ≤ ${d.nutrition.cookMin + 10} min.\n- Ingredients in grams/ml or pieces (unit "g", "ml", "pc", "slice").\nReturn JSON: {"name", "overview", "days": [{"meals": [{"slot","name","kcal","protein","carbs","fat","prepMin","ingredients":[{"item","qty","unit"}]}]}] (exactly 7 days), "tips": [string]}`,
    });
    return mergeAIMeal(d, t, out, seed);
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'AI meal plan failed; using rules engine');
    return null;
  }
}

const inputsHash = (d: OnboardingData) => crypto.createHash('sha256').update(JSON.stringify(d)).digest('hex').slice(0, 16);

/** Generates (or regenerates) the active workout and/or meal plan. Previous active plans are archived. */
export async function generatePlans(userId: Types.ObjectId, kinds: ('workout' | 'meal')[] = ['workout', 'meal']) {
  const { data, targets } = await loadProfile(userId);
  const seed = `${userId}:${Date.now()}`;
  const results: Record<string, unknown> = {};
  await Promise.all(
    kinds.map(async (kind) => {
      let source: 'ai' | 'rules' = 'rules';
      let planData: WorkoutPlanData | MealPlanData;
      if (kind === 'workout') {
        const ai = await aiWorkout(userId, data, targets);
        if (ai) source = 'ai';
        planData = ai ?? buildRulesWorkout(data);
      } else {
        const ai = await aiMeal(userId, data, targets, seed);
        if (ai) source = 'ai';
        planData = ai ?? buildRulesMeal(data, targets, seed);
      }
      const prev = await Plan.findOneAndUpdate({ userId, kind, status: 'active' }, { status: 'archived' }, { new: false }).lean();
      const plan = await Plan.create({
        userId,
        kind,
        source,
        version: (prev?.version ?? 0) + 1,
        inputsHash: inputsHash(data),
        targets: { kcal: targets.kcal, protein: targets.protein, carbs: targets.carbs, fat: targets.fat, waterMl: targets.waterMl },
        data: planData,
        disclaimers: [HEALTH_DISCLAIMER],
      });
      results[kind] = plan.toObject();
    }),
  );
  return results;
}

export async function getOwnedPlan(userId: Types.ObjectId, planId: Types.ObjectId) {
  const plan = await Plan.findOne({ _id: planId, userId });
  if (!plan) throw notFound('Plan');
  return plan;
}

/** Regenerates one workout day (all weeks) with different exercise variants, or one meal-plan day. */
export async function regenerateDay(userId: Types.ObjectId, planId: Types.ObjectId, dayIndex: number) {
  const plan = await getOwnedPlan(userId, planId);
  const { data, targets } = await loadProfile(userId);
  if (plan.kind === 'workout') {
    const w = plan.data as WorkoutPlanData;
    if (!w.weeks[0].days[dayIndex]) throw badRequest('Invalid day');
    const offset = 1 + Math.floor(Math.random() * 5);
    const fresh = buildBaseWeek(data, offset).days[dayIndex];
    const baseDays = w.weeks[0].days.map((d, i) => (i === dayIndex ? { ...fresh, title: d.title, focus: d.focus } : d));
    w.weeks = expandWeeks(baseDays);
  } else {
    const m = plan.data as MealPlanData;
    if (!m.days[dayIndex]) throw badRequest('Invalid day');
    m.days[dayIndex] = buildMealDay(data, targets, dayIndex, `${userId}:${Date.now()}`, 1 + Math.floor(Math.random() * 7));
    m.groceryList = groceryList(m.days);
  }
  plan.markModified('data');
  await plan.save();
  return plan.toObject();
}

export async function regenerateMeal(userId: Types.ObjectId, planId: Types.ObjectId, dayIndex: number, mealIndex: number, swapName?: string) {
  const plan = await getOwnedPlan(userId, planId);
  if (plan.kind !== 'meal') throw badRequest('Not a meal plan');
  const { data, targets } = await loadProfile(userId);
  const m = plan.data as MealPlanData;
  const day = m.days[dayIndex];
  if (!day?.meals[mealIndex]) throw badRequest('Invalid meal');
  day.meals[mealIndex] = swapMeal(data, targets, day.meals[mealIndex], swapName);
  day.totals = totals(day.meals);
  m.groceryList = groceryList(m.days);
  plan.markModified('data');
  await plan.save();
  return plan.toObject();
}

/** Swap an exercise for one of its listed substitutions, across every week of the block. */
export async function swapExercise(userId: Types.ObjectId, planId: Types.ObjectId, dayIndex: number, exIndex: number, replacement?: string) {
  const plan = await getOwnedPlan(userId, planId);
  if (plan.kind !== 'workout') throw badRequest('Not a workout plan');
  const { data } = await loadProfile(userId);
  const pool = availableExercises(data.training.equipment, injuryAvoidTags(data.training.injuries));
  const w = plan.data as WorkoutPlanData;
  const current = w.weeks[0].days[dayIndex]?.exercises[exIndex];
  if (!current) throw badRequest('Invalid exercise');
  const choice = replacement ?? current.substitutions[0];
  const ex = pool.find((e) => e.name === choice && e.pattern === current.pattern);
  if (!ex) throw badRequest('That substitution is not available for your equipment/injuries');
  for (const week of w.weeks) {
    const e = week.days[dayIndex].exercises[exIndex];
    week.days[dayIndex].exercises[exIndex] = { ...e, name: ex.name, cue: ex.cue, substitutions: substitutionsFor(pool, ex.name, ex.pattern) };
  }
  plan.markModified('data');
  await plan.save();
  return plan.toObject();
}

/**
 * Weekly check-in. Compares the 2-week weight trend against the planned rate and nudges calories by ±100-150 kcal
 * (never below the floor), and adjusts accessory volume based on perceived difficulty.
 */
export async function weeklyCheckin(
  userId: Types.ObjectId,
  input: { weightKg?: number; difficulty: 'too_easy' | 'right' | 'too_hard'; adherence: number; energy: number },
) {
  const { data, targets } = await loadProfile(userId);
  if (input.weightKg) await BodyMetric.create({ userId, weightKg: input.weightKg, date: new Date() });
  const since = new Date(Date.now() - 15 * 86400_000);
  const weights = await BodyMetric.find({ userId, date: { $gte: since }, weightKg: { $ne: null } }).sort({ date: 1 }).select('weightKg date').lean();
  const changes: string[] = [];

  const meal = await Plan.findOne({ userId, kind: 'meal', status: 'active' });
  const workout = await Plan.findOne({ userId, kind: 'workout', status: 'active' });
  let kcalDelta = 0;
  if (weights.length >= 2 && input.adherence >= 70) {
    const first = weights[0];
    const last = weights[weights.length - 1];
    const weeks = Math.max(1, (last.date.getTime() - first.date.getTime()) / (7 * 86400_000));
    const actualRate = ((last.weightKg ?? 0) - (first.weightKg ?? 0)) / weeks;
    const planned = targets.weeklyChangeKg;
    if (planned < 0 && actualRate > planned / 2) kcalDelta = -120;
    else if (planned < 0 && actualRate < planned * 1.6) kcalDelta = 120;
    else if (planned > 0 && actualRate < planned / 2) kcalDelta = 120;
    else if (planned > 0 && actualRate > planned * 1.8) kcalDelta = -100;
    else if (planned === 0 && Math.abs(actualRate) > 0.3) kcalDelta = actualRate > 0 ? -100 : 100;
    changes.push(`Weight trend: ${actualRate >= 0 ? '+' : ''}${actualRate.toFixed(2)} kg/week (planned ${planned >= 0 ? '+' : ''}${planned.toFixed(2)}).`);
  } else if (input.adherence < 70) {
    changes.push('Adherence was under 70%, so we keep your targets the same. Focus on consistency this week.');
  } else {
    changes.push('Log your weight a few times this week so we can adjust your calories next check-in.');
  }
  if (input.energy <= 2 && kcalDelta < 0) {
    kcalDelta = 0;
    changes.push('Energy is low, so we are not cutting calories further this week.');
  }

  if (meal && kcalDelta !== 0) {
    const m = meal.data as MealPlanData;
    const floor = CALORIE_FLOOR[data.body.sex];
    const newKcal = Math.max(floor, m.targets.kcal + kcalDelta);
    const realDelta = newKcal - m.targets.kcal;
    if (realDelta !== 0) {
      const carbsDelta = Math.round(realDelta / 4);
      m.targets = { ...m.targets, kcal: newKcal, carbs: Math.max(0, m.targets.carbs + carbsDelta) };
      meal.targets = { ...meal.targets, kcal: newKcal, carbs: m.targets.carbs } as never;
      const rebuilt = buildRulesMeal(data, { ...targets, kcal: newKcal, carbs: m.targets.carbs }, `${userId}:${Date.now()}`);
      m.days = rebuilt.days;
      m.groceryList = rebuilt.groceryList;
      meal.markModified('data');
      changes.push(`Daily calories ${realDelta > 0 ? 'increased' : 'decreased'} by ${Math.abs(realDelta)} kcal to ${newKcal} kcal (carbs adjusted).`);
    } else changes.push('Calories are already at your safe minimum, so we will not cut further.');
  }

  if (workout && input.difficulty !== 'right') {
    const w = workout.data as WorkoutPlanData;
    for (const week of w.weeks)
      for (const day of week.days)
        for (const e of day.exercises) {
          if (e.pattern === 'conditioning') continue;
          if (input.difficulty === 'too_easy') e.rpe = Math.min(9.5, e.rpe + 0.5);
          else {
            e.rpe = Math.max(5, e.rpe - 0.5);
            if (e.sets > 2 && !['squat', 'hinge', 'h_push', 'h_pull', 'v_push', 'v_pull'].includes(e.pattern)) e.sets -= 1;
          }
        }
    workout.markModified('data');
    changes.push(input.difficulty === 'too_easy' ? 'Training intensity increased (+0.5 RPE across the block).' : 'Accessory volume reduced and intensity eased to help you recover.');
  }
  const now = new Date();
  if (meal) {
    meal.lastCheckinAt = now;
    await meal.save();
  }
  if (workout) {
    workout.lastCheckinAt = now;
    await workout.save();
  }
  if (changes.length === 1 && kcalDelta === 0 && input.difficulty === 'right') changes.push('You are right on track. No changes needed. Keep going!');
  return { changes, kcal: (meal?.data as MealPlanData | undefined)?.targets.kcal ?? targets.kcal };
}
