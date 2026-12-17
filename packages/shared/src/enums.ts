/** Shared enumerations used by onboarding, plans and UI. Labels live here so web + api agree. */

export const GOAL_PHYSIQUES = [
  { id: 'lean_toned', label: 'Lean & Toned', blurb: 'Defined, light and athletic. Lower body fat with visible tone.', style: 'Full-body hypertrophy + conditioning, moderate deficit' },
  { id: 'athletic_vtaper', label: 'Athletic / V-Taper', blurb: 'Broad shoulders and back, tight waist.', style: 'Upper/lower split, back & delts priority, slight deficit or recomp' },
  { id: 'muscular_bulk', label: 'Muscular / Bulk', blurb: 'Maximum size and fullness across the frame.', style: 'Push/pull/legs hypertrophy, volume progression, lean surplus' },
  { id: 'shredded_cut', label: 'Shredded / Cut', blurb: 'Stage-lean look while preserving muscle.', style: 'Heavy compounds to keep strength, high protein, steady deficit' },
  { id: 'strength_power', label: 'Strength / Powerlifter', blurb: 'Move big weight on squat, bench and deadlift.', style: 'Low-rep periodised strength blocks, maintenance or small surplus' },
  { id: 'calisthenics', label: 'Calisthenics / Functional', blurb: 'Own your bodyweight: pull-ups, dips, skills.', style: 'Bodyweight progressions, skill work, mobility' },
  { id: 'glute_focused', label: 'Curvy / Glute-focused', blurb: 'Stronger, rounder glutes and legs with a snatched waist.', style: 'Lower-body priority split, hip thrusts & hinges, recomp' },
  { id: 'slim_fit', label: 'Slim & Fit', blurb: 'Healthy, light and energetic. Feel good daily.', style: 'Full-body circuits + cardio base, gentle deficit' },
] as const;
export type GoalPhysique = (typeof GOAL_PHYSIQUES)[number]['id'];
export const GOAL_IDS = GOAL_PHYSIQUES.map((g) => g.id) as [GoalPhysique, ...GoalPhysique[]];

export const SEXES = ['male', 'female', 'other'] as const;
export const SOMATOTYPES = ['ectomorph', 'mesomorph', 'endomorph', 'not_sure'] as const;
export const EXPERIENCE = ['beginner', 'intermediate', 'advanced'] as const;
export const EQUIPMENT = ['gym', 'home', 'dumbbells', 'bodyweight'] as const;
export const SPLITS = ['auto', 'full_body', 'upper_lower', 'ppl', 'bro_split'] as const;
export const DIETS = ['non_veg', 'veg', 'vegan', 'eggetarian', 'pescatarian', 'keto', 'halal'] as const;
export const BUDGETS = ['low', 'medium', 'high'] as const;
export const ACTIVITY_LEVELS = ['sedentary', 'light', 'moderate', 'active', 'very_active'] as const;
export const STRESS_LEVELS = ['low', 'medium', 'high'] as const;
export const CUISINES = ['indian', 'middle_eastern', 'mediterranean', 'asian', 'western', 'mexican'] as const;
export const ALLERGIES = ['nuts', 'dairy', 'gluten', 'eggs', 'soy', 'shellfish'] as const;

export const ACTIVITY_FACTORS: Record<(typeof ACTIVITY_LEVELS)[number], number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const LABELS: Record<string, string> = {
  male: 'Male', female: 'Female', other: 'Prefer not to say',
  ectomorph: 'Ectomorph', mesomorph: 'Mesomorph', endomorph: 'Endomorph', not_sure: 'Not sure',
  beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced',
  gym: 'Full gym', home: 'Home gym', dumbbells: 'Dumbbells only', bodyweight: 'Bodyweight',
  auto: 'Let AI decide', full_body: 'Full body', upper_lower: 'Upper / Lower', ppl: 'Push / Pull / Legs', bro_split: 'Body-part split',
  non_veg: 'Non-veg', veg: 'Vegetarian', vegan: 'Vegan', eggetarian: 'Eggetarian', pescatarian: 'Pescatarian', keto: 'Keto', halal: 'Halal',
  low: 'Low', medium: 'Medium', high: 'High',
  sedentary: 'Sedentary', light: 'Lightly active', moderate: 'Moderately active', active: 'Active', very_active: 'Very active',
  indian: 'Indian', middle_eastern: 'Middle Eastern', mediterranean: 'Mediterranean', asian: 'Asian', western: 'Western', mexican: 'Mexican',
  nuts: 'Nuts', dairy: 'Dairy', gluten: 'Gluten', eggs: 'Eggs', soy: 'Soy', shellfish: 'Shellfish',
};

export const CHALLENGE_TYPES = ['reps', 'steps', 'water', 'duration', 'distance'] as const;
export const REPORT_REASONS = ['spam', 'harassment', 'nudity', 'violence', 'misinformation', 'other'] as const;
