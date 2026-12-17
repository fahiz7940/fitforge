import type { OnboardingData } from '@fitforge/shared';

type Over = Partial<{ [K in keyof OnboardingData]: Partial<OnboardingData[K]> }>;

/** A realistic onboarding profile with per-section overrides. */
export const baseProfile = (over: Over = {}): OnboardingData => ({
  goal: { goalPhysique: 'lean_toned', ...over.goal } as OnboardingData['goal'],
  body: { age: 28, sex: 'male', heightCm: 178, weightKg: 82, targetKg: 76, bodyFat: null, somatotype: 'mesomorph', units: 'metric', ...over.body } as OnboardingData['body'],
  training: { experience: 'intermediate', daysPerWeek: 4, sessionMin: 60, equipment: 'gym', injuries: '', split: 'auto', timelineWeeks: 16, ...over.training } as OnboardingData['training'],
  nutrition: { diet: 'non_veg', allergies: [], cuisines: ['indian', 'mediterranean'], mealsPerDay: 4, budget: 'medium', cookMin: 30, ...over.nutrition } as OnboardingData['nutrition'],
  lifestyle: { sleepH: 7, activity: 'moderate', stress: 'medium', waterL: 2.5, ...over.lifestyle } as OnboardingData['lifestyle'],
});
