import type { OnboardingData } from '@fitforge/shared';
import { injuryAvoidTags } from '../onboarding/safety';
import { availableExercises, type Exercise, type Pattern } from './exercises';
import type { AIWorkout, PlanDay, PlanExercise, WorkoutPlanData } from './types';

/**
 * Deterministic, evidence-based workout builder. Used directly when AI is unavailable and as the safety net
 * (exercise pool, set/rep ranges, weekly progression) when AI is used.
 */

type Slot = Pattern;
interface DayTemplate {
  title: string;
  focus: string;
  slots: Slot[];
}

const T = (title: string, focus: string, slots: Slot[]): DayTemplate => ({ title, focus, slots });

const TEMPLATES: Record<string, DayTemplate[]> = {
  full_body: [
    T('Full Body A', 'Squat + horizontal push/pull', ['squat', 'h_push', 'h_pull', 'hinge', 'lateral', 'core']),
    T('Full Body B', 'Hinge + vertical push/pull', ['hinge', 'v_push', 'v_pull', 'lunge', 'biceps', 'triceps', 'core']),
    T('Full Body C', 'Glutes, chest and back volume', ['squat', 'h_push', 'v_pull', 'hip_thrust', 'rear_delt', 'calves', 'core']),
  ],
  upper_lower: [
    T('Upper Strength', 'Heavy presses and rows', ['h_push', 'h_pull', 'v_push', 'v_pull', 'lateral', 'biceps', 'triceps']),
    T('Lower Strength', 'Squat focus', ['squat', 'hinge', 'lunge', 'ham_iso', 'calves', 'core']),
    T('Upper Hypertrophy', 'Volume for chest, back and arms', ['v_pull', 'h_push', 'h_pull', 'chest_fly', 'rear_delt', 'biceps', 'triceps']),
    T('Lower Hypertrophy', 'Hinge + glutes', ['hinge', 'squat', 'hip_thrust', 'quad_iso', 'calves', 'core']),
  ],
  ppl: [
    T('Push', 'Chest, shoulders, triceps', ['h_push', 'v_push', 'chest_fly', 'lateral', 'triceps', 'dip']),
    T('Pull', 'Back, rear delts, biceps', ['v_pull', 'h_pull', 'rear_delt', 'biceps', 'hinge', 'core']),
    T('Legs', 'Quads, hamstrings, glutes, calves', ['squat', 'hinge', 'lunge', 'ham_iso', 'calves', 'core']),
  ],
  bro_split: [
    T('Chest', 'Chest + triceps', ['h_push', 'h_push', 'chest_fly', 'dip', 'triceps']),
    T('Back', 'Width + thickness', ['v_pull', 'h_pull', 'h_pull', 'rear_delt', 'hinge']),
    T('Legs', 'Full lower body', ['squat', 'hinge', 'lunge', 'quad_iso', 'ham_iso', 'calves']),
    T('Shoulders', 'Delts all angles', ['v_push', 'lateral', 'rear_delt', 'lateral', 'core']),
    T('Arms', 'Biceps + triceps', ['biceps', 'triceps', 'biceps', 'triceps', 'core']),
  ],
  glute: [
    T('Glutes & Hamstrings', 'Hip thrusts and hinges', ['hip_thrust', 'hinge', 'lunge', 'glute_iso', 'ham_iso', 'core']),
    T('Upper Body', 'Shape the shoulders and back', ['v_pull', 'h_push', 'h_pull', 'lateral', 'rear_delt', 'core']),
    T('Glutes & Quads', 'Squats and split squats', ['squat', 'hip_thrust', 'lunge', 'glute_iso', 'calves']),
    T('Full Body Pump', 'Glute volume + upper accessories', ['hip_thrust', 'hinge', 'glute_iso', 'v_push', 'h_pull', 'core']),
  ],
  calisthenics: [
    T('Skills & Push', 'Handstand + pressing strength', ['skill', 'h_push', 'dip', 'v_push', 'core']),
    T('Pull & Core', 'Pull-up strength', ['v_pull', 'h_pull', 'skill', 'rear_delt', 'biceps', 'core']),
    T('Legs & Engine', 'Single-leg strength + conditioning', ['lunge', 'squat', 'hinge', 'calves', 'conditioning']),
  ],
  strength: [
    T('Squat Day', 'Heavy squat + lower accessories', ['squat', 'hinge', 'lunge', 'core']),
    T('Bench Day', 'Heavy bench + upper accessories', ['h_push', 'h_pull', 'triceps', 'rear_delt']),
    T('Deadlift Day', 'Heavy pull + posterior chain', ['hinge', 'squat', 'v_pull', 'core']),
    T('Press Day', 'Overhead press + upper volume', ['v_push', 'h_push', 'v_pull', 'biceps', 'lateral']),
  ],
};

function chooseTemplate(d: OnboardingData): { key: string; days: DayTemplate[] } {
  const n = d.training.daysPerWeek;
  const goal = d.goal.goalPhysique;
  const take = (key: string, list: DayTemplate[]) => ({ key, days: Array.from({ length: n }, (_, i) => list[i % list.length]) });
  if (d.training.split !== 'auto') {
    const key = d.training.split;
    return take(key, TEMPLATES[key]);
  }
  if (goal === 'glute_focused') return take('glute', TEMPLATES.glute);
  if (goal === 'calisthenics' || d.training.equipment === 'bodyweight') return take('calisthenics', TEMPLATES.calisthenics);
  if (goal === 'strength_power') return take('strength', n <= 3 ? [TEMPLATES.strength[0], TEMPLATES.strength[1], TEMPLATES.strength[2]] : TEMPLATES.strength);
  if (n <= 3) return take('full_body', TEMPLATES.full_body);
  if (n === 4) return take('upper_lower', TEMPLATES.upper_lower);
  if (n === 5) return take('ppl', [...TEMPLATES.ppl, TEMPLATES.upper_lower[0], TEMPLATES.upper_lower[1]]);
  return take('ppl', TEMPLATES.ppl);
}

interface Scheme {
  sets: number;
  reps: string;
  restSec: number;
  tempo: string;
  rpe: number;
}

function schemeFor(goal: string, role: 'main' | 'secondary' | 'accessory' | 'conditioning' | 'skill', d: OnboardingData): Scheme {
  let s: Scheme;
  if (role === 'conditioning') return { sets: 1, reps: '10-15 min', restSec: 60, tempo: 'steady', rpe: 7 };
  if (role === 'skill') s = { sets: 4, reps: '20-30s', restSec: 90, tempo: 'hold', rpe: 7 };
  else if (goal === 'strength_power')
    s = role === 'main' ? { sets: 5, reps: d.training.experience === 'beginner' ? '5' : '3-5', restSec: 180, tempo: '2-0-X-0', rpe: 8 }
      : role === 'secondary' ? { sets: 4, reps: '6-8', restSec: 120, tempo: '2-0-1-0', rpe: 8 }
      : { sets: 3, reps: '8-12', restSec: 75, tempo: '2-0-1-0', rpe: 8 };
  else if (['muscular_bulk', 'athletic_vtaper', 'glute_focused'].includes(goal))
    s = role === 'main' ? { sets: 4, reps: '6-8', restSec: 150, tempo: '3-0-1-0', rpe: 8 }
      : role === 'secondary' ? { sets: 3, reps: '8-12', restSec: 90, tempo: '3-0-1-0', rpe: 8 }
      : { sets: 3, reps: '12-15', restSec: 60, tempo: '2-1-1-0', rpe: 9 };
  else if (goal === 'calisthenics')
    s = role === 'main' ? { sets: 4, reps: '5-8', restSec: 120, tempo: '3-0-1-0', rpe: 8 } : { sets: 3, reps: '8-15', restSec: 75, tempo: '2-0-1-0', rpe: 8 };
  else
    s = role === 'main' ? { sets: 3, reps: '6-10', restSec: 120, tempo: '3-0-1-0', rpe: 8 }
      : role === 'secondary' ? { sets: 3, reps: '10-12', restSec: 75, tempo: '2-0-1-0', rpe: 8 }
      : { sets: 3, reps: '12-15', restSec: 45, tempo: '2-0-1-0', rpe: 8 };

  if (d.training.experience === 'beginner') {
    s.sets = Math.max(2, s.sets - 1);
    s.rpe = Math.min(s.rpe, 7);
  } else if (d.training.experience === 'advanced' && role === 'main') s.sets += 1;
  const conservative = d.body.age < 18 || d.body.age >= 65 || d.lifestyle.sleepH < 6 || d.lifestyle.stress === 'high';
  if (conservative) s.rpe = Math.max(6, s.rpe - 1);
  return { ...s };
}

const WARMUPS: Partial<Record<Pattern, string>> = {
  squat: 'Hip openers + bodyweight squats x10',
  hinge: 'Hip hinges with dowel x10, glute bridges x10',
  hip_thrust: 'Glute bridges x15, banded clamshells x10/side',
  lunge: 'Leg swings x10/side, reverse lunges x6/side',
  h_push: 'Band pull-aparts x15, scap push-ups x10',
  v_push: 'Wall slides x10, band dislocates x10',
  h_pull: 'Cat-cow x8, band rows x15',
  v_pull: 'Dead hang 20s, scap pulls x8',
  skill: 'Wrist circles 30s, wall plank 30s',
};
const COOLDOWNS: Partial<Record<Pattern, string>> = {
  squat: 'Couch stretch 45s/side',
  hinge: 'Hamstring stretch 45s/side',
  hip_thrust: 'Pigeon stretch 45s/side',
  h_push: 'Doorway pec stretch 45s/side',
  v_push: 'Overhead lat stretch 45s',
  v_pull: "Child's pose with side reach 60s",
  h_pull: 'Thread-the-needle 30s/side',
};

/** Pick the k-th usable exercise for a pattern (k varies to avoid repeating a lift twice a week). */
function pick(pool: Exercise[], pattern: Pattern, variant: number, used: Set<string>): Exercise | null {
  const options = pool.filter((e) => e.pattern === pattern);
  if (!options.length) return null;
  for (let i = 0; i < options.length; i++) {
    const ex = options[(variant + i) % options.length];
    if (!used.has(ex.name)) return ex;
  }
  return null;
}

export function substitutionsFor(pool: Exercise[], name: string, pattern: string): string[] {
  return pool.filter((e) => e.pattern === pattern && e.name !== name).slice(0, 3).map((e) => e.name);
}

function estimateMinutes(exs: PlanExercise[]): number {
  const work = exs.reduce((m, e) => m + (e.pattern === 'conditioning' ? 12 : e.sets * (0.75 + e.restSec / 60)), 0);
  return Math.round(work + 8);
}

/** Build the base week from templates. `variantOffset` lets "regenerate day" choose different exercises. */
export function buildBaseWeek(d: OnboardingData, variantOffset = 0): { split: string; days: PlanDay[] } {
  const avoid = injuryAvoidTags(d.training.injuries);
  const pool = availableExercises(d.training.equipment, avoid);
  const { key, days } = chooseTemplate(d);
  const maxExercises = Math.max(3, Math.min(8, Math.floor(d.training.sessionMin / 9)));
  const goal = d.goal.goalPhysique;
  const patternCount = new Map<Pattern, number>();
  const wantsFinisher = ['lean_toned', 'shredded_cut', 'slim_fit'].includes(goal) && d.training.sessionMin >= 45;

  const built = days.map((tpl, i) => {
    const used = new Set<string>();
    const exercises: PlanExercise[] = [];
    const slots = tpl.slots.slice(0, wantsFinisher ? maxExercises - 1 : maxExercises);
    slots.forEach((pattern, idx) => {
      const count = patternCount.get(pattern) ?? 0;
      patternCount.set(pattern, count + 1);
      const ex = pick(pool, pattern, count + variantOffset, used);
      if (!ex) return;
      used.add(ex.name);
      const role = pattern === 'skill' ? 'skill' : pattern === 'conditioning' ? 'conditioning' : idx === 0 && ex.compound ? 'main' : ex.compound ? 'secondary' : 'accessory';
      const s = schemeFor(goal, role, d);
      exercises.push({ name: ex.name, pattern: ex.pattern, ...s, cue: ex.cue, substitutions: substitutionsFor(pool, ex.name, ex.pattern) });
    });
    if (wantsFinisher) {
      const fin = pick(pool, 'conditioning', i + variantOffset, used);
      if (fin) exercises.push({ name: fin.name, pattern: 'conditioning', ...schemeFor(goal, 'conditioning', d), cue: fin.cue, substitutions: substitutionsFor(pool, fin.name, 'conditioning') });
    }
    const first = tpl.slots[0];
    return {
      day: i + 1,
      title: tpl.title,
      focus: tpl.focus,
      estMin: estimateMinutes(exercises),
      warmup: ['5 min easy cardio (bike, row or brisk walk)', WARMUPS[first] ?? 'Dynamic mobility flow 3 min', 'Ramp-up: 2-3 lighter sets of your first lift'],
      cooldown: ['3-5 min easy walk', COOLDOWNS[first] ?? 'Full-body stretch 3 min', 'Box breathing 1 min (4-4-4-4)'],
      exercises,
    } satisfies PlanDay;
  });
  return { split: key, days: built };
}

/** 4-week block: base → +reps/load → +1 set on compounds → deload. */
export function expandWeeks(days: PlanDay[]): WorkoutPlanData['weeks'] {
  const clone = (x: PlanDay[]) => JSON.parse(JSON.stringify(x)) as PlanDay[];
  const w1 = clone(days);
  const w2 = clone(days);
  const w3 = clone(days).map((day) => ({
    ...day,
    exercises: day.exercises.map((e) => (e.pattern !== 'conditioning' && isCompound(e) ? { ...e, sets: Math.min(8, e.sets + 1), rpe: Math.min(9.5, e.rpe + 0.5) } : e)),
  }));
  const w4 = clone(days).map((day) => ({
    ...day,
    exercises: day.exercises.map((e) => ({ ...e, sets: Math.max(1, Math.ceil(e.sets * 0.6)), rpe: Math.max(5, e.rpe - 2) })),
  }));
  for (const w of [w1, w2, w3, w4]) for (const d of w) d.estMin = estimateMinutes(d.exercises);
  return [
    { week: 1, focus: 'Foundation', note: 'Learn the movements and leave 2-3 reps in the tank. Log every set so we can progress you.', days: w1 },
    { week: 2, focus: 'Build', note: 'Same sets. Add 1 rep per set or 2.5% load where last week felt smooth.', days: w2 },
    { week: 3, focus: 'Overload', note: 'One extra set on compound lifts. Push close to the target RPE.', days: w3 },
    { week: 4, focus: 'Deload', note: 'Fewer sets and lighter efforts so you recover and come back stronger. Then the block repeats with heavier loads.', days: w4 },
  ];
}

const isCompound = (e: PlanExercise) => ['squat', 'hinge', 'hip_thrust', 'lunge', 'h_push', 'v_push', 'h_pull', 'v_pull', 'dip'].includes(e.pattern);

export function buildRulesWorkout(d: OnboardingData): WorkoutPlanData {
  const { split, days } = buildBaseWeek(d);
  const goalName: Record<string, string> = {
    lean_toned: 'Lean & Toned', athletic_vtaper: 'V-Taper Builder', muscular_bulk: 'Mass Builder', shredded_cut: 'Shred Protocol',
    strength_power: 'Strength Block', calisthenics: 'Bodyweight Mastery', glute_focused: 'Glute Lab', slim_fit: 'Slim & Fit Flow',
  };
  return {
    name: `${goalName[d.goal.goalPhysique] ?? 'Custom'} · ${d.training.daysPerWeek}-Day`,
    overview: `A ${d.training.daysPerWeek}-day ${split.replace('_', ' ')} program for ${d.training.experience} lifters using ${d.training.equipment === 'gym' ? 'a full gym' : d.training.equipment === 'home' ? 'a home gym' : d.training.equipment === 'dumbbells' ? 'dumbbells' : 'bodyweight only'}. Each 4-week block builds volume and load, then deloads so you keep progressing without burning out.`,
    split,
    daysPerWeek: d.training.daysPerWeek,
    sessionMin: d.training.sessionMin,
    weeks: expandWeeks(days),
    progression: [
      'Double progression: when you hit the top of the rep range on every set, add 2.5-5% load next session.',
      'RPE 8 means about 2 reps left in the tank. Never grind ugly reps.',
      'Missed reps two sessions in a row? Drop the load 5-10% and build back up.',
      'Week 4 is a deload. Keep moving, but take it easy.',
    ],
    safetyNotes: d.training.injuries.trim()
      ? [`Exercises that load your reported issue (“${d.training.injuries.slice(0, 80)}”) were excluded. Stop any movement that causes pain.`]
      : [],
  };
}

/** Merge an AI week into a safe plan: unknown exercises are replaced from the pool; numbers are clamped. */
export function mergeAIWorkout(d: OnboardingData, ai: AIWorkout): WorkoutPlanData | null {
  const avoid = injuryAvoidTags(d.training.injuries);
  const pool = availableExercises(d.training.equipment, avoid);
  const byName = new Map(pool.map((e) => [e.name.toLowerCase(), e]));
  const base = buildRulesWorkout(d);
  if (ai.days.length !== d.training.daysPerWeek) return null;
  let unknown = 0;
  const days: PlanDay[] = ai.days.map((day, i) => {
    const used = new Set<string>();
    const exercises: PlanExercise[] = [];
    for (const x of day.exercises) {
      const ex = byName.get(x.name.toLowerCase());
      if (!ex || used.has(ex.name)) {
        unknown++;
        continue;
      }
      used.add(ex.name);
      exercises.push({
        name: ex.name,
        pattern: ex.pattern,
        sets: Math.min(6, Math.max(1, x.sets)),
        reps: x.reps,
        restSec: Math.min(300, Math.max(30, x.restSec)),
        tempo: x.tempo || '2-0-1-0',
        rpe: Math.min(d.training.experience === 'beginner' ? 8 : 9.5, Math.max(5, x.rpe)),
        cue: x.cue || ex.cue,
        substitutions: substitutionsFor(pool, ex.name, ex.pattern),
      });
    }
    const baseDay = base.weeks[0].days[i];
    return { ...baseDay, title: day.title, focus: day.focus, exercises: exercises.length >= 3 ? exercises : baseDay.exercises, estMin: estimateMinutes(exercises) };
  });
  if (unknown > ai.days.length * 2) return null; // AI ignored the library too much; use rules.
  return { ...base, name: ai.name, overview: ai.overview, weeks: expandWeeks(days), progression: ai.progression };
}
