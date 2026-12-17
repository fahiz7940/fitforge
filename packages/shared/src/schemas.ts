import { z } from 'zod';
import {
  ACTIVITY_LEVELS, ALLERGIES, BUDGETS, CHALLENGE_TYPES, CUISINES, DIETS, EQUIPMENT, EXPERIENCE, GOAL_IDS,
  REPORT_REASONS, SEXES, SOMATOTYPES, SPLITS, STRESS_LEVELS,
} from './enums';

/* ---------------- Auth ---------------- */
export const passwordSchema = z
  .string()
  .min(8, 'At least 8 characters')
  .max(128, 'Too long')
  .regex(/[a-z]/, 'Add a lowercase letter')
  .regex(/[A-Z]/, 'Add an uppercase letter')
  .regex(/[0-9]/, 'Add a number');

export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'At least 3 characters')
  .max(24, 'At most 24 characters')
  .regex(/^[a-zA-Z0-9_.]+$/, 'Letters, numbers, _ and . only');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Tell us your name').max(50),
  username: usernameSchema,
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: passwordSchema,
  acceptTerms: z.literal(true, { errorMap: () => ({ message: 'Please accept the terms' }) }),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password').max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email') });
export const resetSchema = z.object({ token: z.string().min(10), password: passwordSchema });

/** 0-4 strength score used by the password meter. */
export function passwordStrength(pw: string): number {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/[0-9]/.test(pw)) s++;
  if (/[^a-zA-Z0-9]/.test(pw)) s++;
  return Math.min(4, s);
}

/* ---------------- Onboarding ---------------- */
export const goalStepSchema = z.object({ goalPhysique: z.enum(GOAL_IDS) });

export const bodyStepSchema = z.object({
  age: z.coerce.number().int().min(16, 'FitForge is for ages 16+').max(90),
  sex: z.enum(SEXES),
  heightCm: z.coerce.number().min(120, 'Check height').max(230, 'Check height'),
  weightKg: z.coerce.number().min(35, 'Check weight').max(250, 'Check weight'),
  targetKg: z.coerce.number().min(35, 'Check target').max(250, 'Check target'),
  bodyFat: z.coerce.number().min(3).max(60).optional().nullable(),
  somatotype: z.enum(SOMATOTYPES),
  units: z.enum(['metric', 'imperial']).default('metric'),
});

export const trainingStepSchema = z.object({
  experience: z.enum(EXPERIENCE),
  daysPerWeek: z.coerce.number().int().min(2).max(6),
  sessionMin: z.coerce.number().int().min(20).max(120),
  equipment: z.enum(EQUIPMENT),
  injuries: z.string().trim().max(300).default(''),
  split: z.enum(SPLITS),
  timelineWeeks: z.coerce.number().int().min(4).max(52),
});

export const nutritionStepSchema = z.object({
  diet: z.enum(DIETS),
  allergies: z.array(z.enum(ALLERGIES)).max(ALLERGIES.length).default([]),
  cuisines: z.array(z.enum(CUISINES)).min(1, 'Pick at least one favourite cuisine').max(CUISINES.length),
  mealsPerDay: z.coerce.number().int().min(2).max(6),
  budget: z.enum(BUDGETS),
  cookMin: z.coerce.number().int().min(5).max(120),
});

export const lifestyleStepSchema = z.object({
  sleepH: z.coerce.number().min(3).max(12),
  activity: z.enum(ACTIVITY_LEVELS),
  stress: z.enum(STRESS_LEVELS),
  waterL: z.coerce.number().min(0.5).max(8),
});

export const onboardingSchema = z.object({
  goal: goalStepSchema,
  body: bodyStepSchema,
  training: trainingStepSchema,
  nutrition: nutritionStepSchema,
  lifestyle: lifestyleStepSchema,
});
export type OnboardingData = z.infer<typeof onboardingSchema>;
export const ONBOARDING_STEPS = ['goal', 'body', 'training', 'nutrition', 'lifestyle'] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];
export const stepSchemas = {
  goal: goalStepSchema,
  body: bodyStepSchema,
  training: trainingStepSchema,
  nutrition: nutritionStepSchema,
  lifestyle: lifestyleStepSchema,
} as const;

/* ---------------- Profile ---------------- */
export const updateMeSchema = z.object({
  name: z.string().trim().min(2).max(50).optional(),
  username: usernameSchema.optional(),
  bio: z.string().trim().max(160).optional(),
  avatarUrl: z.string().max(500).optional(),
  isPrivate: z.boolean().optional(),
  settings: z
    .object({
      units: z.enum(['metric', 'imperial']).optional(),
      theme: z.enum(['dark', 'light', 'system']).optional(),
      weeklyRecap: z.boolean().optional(),
    })
    .optional(),
});

/* ---------------- Logging ---------------- */
export const setSchema = z.object({
  reps: z.coerce.number().int().min(0).max(1000),
  weightKg: z.coerce.number().min(0).max(1000),
  rpe: z.coerce.number().min(1).max(10).optional().nullable(),
  done: z.boolean().default(true),
});
export const workoutLogSchema = z.object({
  title: z.string().trim().min(1).max(80),
  date: z.coerce.date().optional(),
  durationMin: z.coerce.number().int().min(1).max(600),
  notes: z.string().trim().max(500).default(''),
  planId: z.string().optional(),
  exercises: z
    .array(z.object({ name: z.string().trim().min(1).max(80), sets: z.array(setSchema).min(1).max(30) }))
    .min(1, 'Add at least one exercise')
    .max(30),
});
export type WorkoutLogInput = z.infer<typeof workoutLogSchema>;

export const bodyMetricSchema = z.object({
  date: z.coerce.date().optional(),
  weightKg: z.coerce.number().min(30).max(300).optional().nullable(),
  waist: z.coerce.number().min(30).max(250).optional().nullable(),
  chest: z.coerce.number().min(30).max(250).optional().nullable(),
  hips: z.coerce.number().min(30).max(250).optional().nullable(),
  arm: z.coerce.number().min(10).max(100).optional().nullable(),
  thigh: z.coerce.number().min(20).max(120).optional().nullable(),
  photoUrl: z.string().max(500).optional().nullable(),
});

export const mealEntrySchema = z.object({
  name: z.string().trim().min(1).max(80),
  kcal: z.coerce.number().min(0).max(5000),
  protein: z.coerce.number().min(0).max(500).default(0),
  carbs: z.coerce.number().min(0).max(800).default(0),
  fat: z.coerce.number().min(0).max(400).default(0),
  source: z.enum(['plan', 'custom']).default('custom'),
});
export const mealLogSchema = z.object({
  meals: z.array(mealEntrySchema).max(30),
  waterMl: z.coerce.number().int().min(0).max(10000),
});

/* ---------------- Challenges ---------------- */
export const challengeSchema = z.object({
  title: z.string().trim().min(3).max(60),
  description: z.string().trim().min(5).max(300),
  type: z.enum(CHALLENGE_TYPES),
  target: z.coerce.number().positive().max(100000),
  unit: z.string().trim().min(1).max(20),
  xpReward: z.coerce.number().int().min(10).max(1000).default(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  emoji: z.string().max(8).default('🔥'),
});
export const challengeProgressSchema = z.object({ amount: z.coerce.number().positive().max(100000) });

/* ---------------- Social ---------------- */
export const mediaSchema = z.object({
  url: z.string().min(1).max(500),
  type: z.enum(['image', 'video']),
  w: z.number().int().positive().max(10000).optional(),
  h: z.number().int().positive().max(10000).optional(),
});
export const createPostSchema = z.object({
  caption: z.string().trim().max(2200).default(''),
  media: z.array(mediaSchema).min(1, 'Add a photo or video').max(10),
  challengeId: z.string().optional(),
  workoutLogId: z.string().optional(),
});
export const createCommentSchema = z.object({
  body: z.string().trim().min(1, 'Say something').max(1000),
  parentId: z.string().optional().nullable(),
});
export const createStorySchema = z.object({ media: mediaSchema, caption: z.string().trim().max(120).default('') });
export const reportSchema = z.object({
  targetType: z.enum(['post', 'comment', 'user', 'story']),
  targetId: z.string().min(1),
  reason: z.enum(REPORT_REASONS),
  note: z.string().trim().max(500).default(''),
});
export const createClubSchema = z.object({
  name: z.string().trim().min(3).max(40),
  description: z.string().trim().min(10).max(300),
  tags: z.array(z.string().trim().min(2).max(20)).max(5).default([]),
  emoji: z.string().max(8).default('💪'),
});
export const buddyPrefsSchema = z.object({
  visible: z.boolean(),
  city: z.string().trim().max(60).default(''),
  schedule: z.array(z.enum(['early_morning', 'morning', 'afternoon', 'evening', 'night'])).max(5).default([]),
  interests: z.array(z.string().trim().min(2).max(24)).max(8).default([]),
  bio: z.string().trim().max(200).default(''),
});
export const coachMessageSchema = z.object({ message: z.string().trim().min(1).max(1000) });
