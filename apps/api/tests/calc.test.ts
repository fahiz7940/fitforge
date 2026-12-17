import { describe, expect, it } from 'vitest';
import { bmrMifflin, computeTargets } from '../src/modules/onboarding/calc';
import { assessRisk, injuryAvoidTags } from '../src/modules/onboarding/safety';
import { baseProfile } from './fixtures';

describe('Mifflin-St Jeor', () => {
  it('matches the published formula', () => {
    expect(bmrMifflin('male', 80, 180, 30)).toBeCloseTo(10 * 80 + 6.25 * 180 - 5 * 30 + 5);
    expect(bmrMifflin('female', 60, 165, 25)).toBeCloseTo(10 * 60 + 6.25 * 165 - 5 * 25 - 161);
  });
});

describe('computeTargets', () => {
  it('creates a moderate deficit for a cutting goal and balances macros', () => {
    const t = computeTargets(baseProfile());
    expect(t.kcal).toBeLessThan(t.tdee);
    expect(t.adjustmentPct).toBeGreaterThanOrEqual(-20);
    const macroKcal = t.protein * 4 + t.carbs * 4 + t.fat * 9;
    expect(Math.abs(macroKcal - t.kcal)).toBeLessThan(40);
  });

  it('never goes below the calorie floor', () => {
    const t = computeTargets(baseProfile({ goal: { goalPhysique: 'shredded_cut' }, body: { sex: 'female', weightKg: 48, heightCm: 152, targetKg: 44, age: 40 }, lifestyle: { activity: 'sedentary' } }));
    expect(t.kcal).toBeGreaterThanOrEqual(1200);
  });

  it('never prescribes a deficit to minors or underweight users', () => {
    const minor = computeTargets(baseProfile({ body: { age: 16 }, goal: { goalPhysique: 'shredded_cut' } }));
    expect(minor.kcal).toBeGreaterThanOrEqual(minor.tdee);
    const thin = computeTargets(baseProfile({ body: { weightKg: 52, heightCm: 180, targetKg: 50 }, goal: { goalPhysique: 'shredded_cut' } }));
    expect(thin.kcal).toBeGreaterThanOrEqual(thin.tdee);
  });

  it('caps weekly loss at ~1% bodyweight', () => {
    const t = computeTargets(baseProfile({ goal: { goalPhysique: 'shredded_cut' }, body: { weightKg: 60, targetKg: 50 } }));
    expect(Math.abs(t.weeklyChangeKg)).toBeLessThanOrEqual(0.61);
  });

  it('gives a surplus for bulking and keeps keto carbs low', () => {
    expect(computeTargets(baseProfile({ goal: { goalPhysique: 'muscular_bulk' }, body: { targetKg: 88 } })).adjustmentPct).toBeGreaterThan(0);
    expect(computeTargets(baseProfile({ nutrition: { diet: 'keto' } })).carbs).toBeLessThanOrEqual(30);
  });
});

describe('safety', () => {
  it('flags minors, aggressive loss and injuries', () => {
    const d = baseProfile({ body: { age: 17, weightKg: 90, targetKg: 70 }, training: { timelineWeeks: 8, injuries: 'bad left knee' } });
    const codes = assessRisk(d, computeTargets(d)).map((f) => f.code);
    expect(codes).toEqual(expect.arrayContaining(['minor', 'aggressive_loss', 'injury']));
  });

  it('maps injury text to avoid tags', () => {
    expect(injuryAvoidTags('Lower back disc issue and sore shoulder')).toEqual(expect.arrayContaining(['spine', 'shoulder']));
  });
});
