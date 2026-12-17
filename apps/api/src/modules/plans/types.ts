import { z } from 'zod';

/* ---------- Stored plan shapes ---------- */
export const planExerciseSchema = z.object({
  name: z.string(),
  pattern: z.string(),
  sets: z.number().int().min(1).max(8),
  reps: z.string().max(20),
  restSec: z.number().int().min(15).max(300),
  tempo: z.string().max(12),
  rpe: z.number().min(5).max(10),
  cue: z.string().max(200).default(''),
  substitutions: z.array(z.string()).max(4).default([]),
});
export type PlanExercise = z.infer<typeof planExerciseSchema>;

export const planDaySchema = z.object({
  day: z.number().int().min(1).max(7),
  title: z.string().max(60),
  focus: z.string().max(80),
  estMin: z.number().int(),
  warmup: z.array(z.string()),
  cooldown: z.array(z.string()),
  exercises: z.array(planExerciseSchema).min(1),
});
export type PlanDay = z.infer<typeof planDaySchema>;

export interface WorkoutPlanData {
  name: string;
  overview: string;
  split: string;
  daysPerWeek: number;
  sessionMin: number;
  weeks: { week: number; focus: string; note: string; days: PlanDay[] }[];
  progression: string[];
  safetyNotes: string[];
}

export interface MealItem {
  slot: string;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  prepMin: number;
  ingredients: { item: string; qty: number; unit: string }[];
  swaps: { name: string; kcal: number }[];
}
export interface MealDay {
  day: number;
  label: string;
  meals: MealItem[];
  totals: { kcal: number; protein: number; carbs: number; fat: number };
}
export interface MealPlanData {
  name: string;
  overview: string;
  targets: { kcal: number; protein: number; carbs: number; fat: number; waterMl: number };
  days: MealDay[];
  groceryList: { item: string; qty: number; unit: string }[];
  tips: string[];
}

/* ---------- AI output contracts (validated with Zod, retried on failure) ---------- */
export const aiWorkoutSchema = z.object({
  name: z.string().min(3).max(60),
  overview: z.string().min(10).max(600),
  days: z
    .array(
      z.object({
        title: z.string().min(2).max(60),
        focus: z.string().min(2).max(80),
        exercises: z
          .array(
            z.object({
              name: z.string(),
              sets: z.number().int().min(1).max(6),
              reps: z.string().min(1).max(20),
              restSec: z.number().int().min(30).max(300),
              tempo: z.string().max(12),
              rpe: z.number().min(5).max(10),
              cue: z.string().max(200),
            }),
          )
          .min(3)
          .max(9),
      }),
    )
    .min(2)
    .max(6),
  progression: z.array(z.string().max(200)).min(1).max(6),
});
export type AIWorkout = z.infer<typeof aiWorkoutSchema>;

export const aiMealDaySchema = z.object({
  meals: z
    .array(
      z.object({
        slot: z.string().max(20),
        name: z.string().min(3).max(60),
        kcal: z.number().min(80).max(1500),
        protein: z.number().min(0).max(150),
        carbs: z.number().min(0).max(250),
        fat: z.number().min(0).max(120),
        prepMin: z.number().int().min(1).max(120),
        ingredients: z.array(z.object({ item: z.string().max(50), qty: z.number().positive().max(2000), unit: z.string().max(10) })).min(1).max(12),
      }),
    )
    .min(2)
    .max(6),
});
export const aiMealPlanSchema = z.object({
  name: z.string().min(3).max(60),
  overview: z.string().min(10).max(500),
  days: z.array(aiMealDaySchema).length(7),
  tips: z.array(z.string().max(200)).min(1).max(6),
});
export type AIMealPlan = z.infer<typeof aiMealPlanSchema>;
