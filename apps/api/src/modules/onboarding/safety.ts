import type { OnboardingData } from '@fitforge/shared';
import type { Targets } from './calc';

export interface RiskFlag {
  code: string;
  severity: 'info' | 'warn' | 'block';
  message: string;
}

export const HEALTH_DISCLAIMER =
  'FitForge provides general fitness information, not medical advice. Consult a doctor before starting a new training or nutrition program, especially if you have a medical condition, injury, are pregnant or take medication. Stop exercising and seek help if you feel pain, dizziness or chest discomfort.';

/** Red-flag screening. Flags are shown to the user and make generation more conservative. */
export function assessRisk(d: OnboardingData, t: Targets): RiskFlag[] {
  const flags: RiskFlag[] = [];
  const { body, training, lifestyle } = d;
  const bmi = body.weightKg / (body.heightCm / 100) ** 2;

  if (body.age < 18)
    flags.push({ code: 'minor', severity: 'warn', message: 'You are under 18, so we avoid calorie deficits and keep training loads moderate. Please involve a parent, coach or doctor.' });
  if (body.age >= 65)
    flags.push({ code: 'senior', severity: 'info', message: 'At 65+, get medical clearance first. Your plan uses conservative loads and extra mobility work.' });
  if (bmi < 18.5)
    flags.push({ code: 'underweight', severity: 'warn', message: `Your BMI (${bmi.toFixed(1)}) is below the healthy range, so your plan focuses on gaining strength and weight, not losing it.` });
  if (bmi >= 35)
    flags.push({ code: 'high_bmi', severity: 'info', message: 'Joint-friendly, low-impact options are prioritised. Medical clearance is recommended before intense training.' });
  if (body.targetKg < 18.5 * (body.heightCm / 100) ** 2)
    flags.push({ code: 'target_underweight', severity: 'warn', message: 'Your target weight is below the healthy BMI range. We plan toward a healthier milestone instead.' });

  const deltaKg = body.targetKg - body.weightKg;
  const weeklyPctNeeded = Math.abs(deltaKg) / training.timelineWeeks / body.weightKg;
  if (deltaKg < 0 && weeklyPctNeeded > 0.01)
    flags.push({
      code: 'aggressive_loss',
      severity: 'warn',
      message: `Losing ${Math.abs(deltaKg).toFixed(1)} kg in ${training.timelineWeeks} weeks needs more than 1% of bodyweight per week. We cap the pace at a safe ${Math.abs(t.weeklyChangeKg).toFixed(2)} kg/week. Expect about ${Math.ceil(Math.abs(deltaKg) / Math.max(0.1, Math.abs(t.weeklyChangeKg)))} weeks.`,
    });
  if (deltaKg > 0 && weeklyPctNeeded > 0.005)
    flags.push({ code: 'aggressive_gain', severity: 'info', message: 'Lean gains are slow. We cap the surplus to limit fat gain, so give it a little longer than planned.' });

  if (training.injuries.trim())
    flags.push({ code: 'injury', severity: 'warn', message: 'Exercises that load your reported injury area are excluded. Get it assessed by a physiotherapist before training through pain.' });
  if (lifestyle.sleepH < 6)
    flags.push({ code: 'low_sleep', severity: 'info', message: 'Under 6 hours of sleep slows recovery. We keep training volume conservative until sleep improves.' });
  if (lifestyle.stress === 'high')
    flags.push({ code: 'high_stress', severity: 'info', message: 'High stress affects recovery, so your plan includes a lighter week every 4th week.' });
  return flags;
}

/** Keyword mapping from free-text injuries to exercise tags to avoid. */
export function injuryAvoidTags(injuries: string): string[] {
  const s = injuries.toLowerCase();
  const tags = new Set<string>();
  if (/knee|acl|menisc|patell/.test(s)) tags.add('knee');
  if (/shoulder|rotator|labrum|ac joint/.test(s)) tags.add('shoulder');
  if (/back|spine|disc|lumbar|sciatica/.test(s)) tags.add('spine');
  if (/wrist|carpal/.test(s)) tags.add('wrist');
  if (/elbow|tennis|golfer/.test(s)) tags.add('elbow');
  if (/ankle|achilles/.test(s)) tags.add('ankle');
  if (/hip/.test(s)) tags.add('hip');
  if (/neck|cervical/.test(s)) tags.add('neck');
  return [...tags];
}
