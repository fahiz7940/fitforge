import { Router } from 'express';
import { ONBOARDING_STEPS, onboardingSchema, stepSchemas, type OnboardingStep } from '@fitforge/shared';
import { requireAuth, uid } from '../../middleware/auth';
import { ah } from '../../utils/async';
import { badRequest } from '../../utils/AppError';
import { User } from '../users/model';
import { computeTargets } from './calc';
import { Profile } from './model';
import { HEALTH_DISCLAIMER, assessRisk } from './safety';

export const onboardingRouter = Router();
onboardingRouter.use(requireAuth);

/** Current saved progress so the wizard can resume. */
onboardingRouter.get(
  '/',
  ah(async (req, res) => {
    const p = await Profile.findOne({ userId: uid(req) }).lean();
    res.json({ profile: p ?? null, steps: ONBOARDING_STEPS, disclaimer: HEALTH_DISCLAIMER });
  }),
);

/** Save a single step. Validated against that step's schema. */
onboardingRouter.put(
  '/:step',
  ah(async (req, res) => {
    const step = req.params.step as OnboardingStep;
    if (!ONBOARDING_STEPS.includes(step)) throw badRequest('Unknown step');
    const data = stepSchemas[step].parse(req.body);
    const index = ONBOARDING_STEPS.indexOf(step);
    const p = await Profile.findOneAndUpdate(
      { userId: uid(req) },
      { $set: { [step]: data }, $max: { step: index + 1 } },
      { upsert: true, new: true, lean: true },
    );
    if (step === 'goal') await User.updateOne({ _id: uid(req) }, { goalPhysique: (data as { goalPhysique: string }).goalPhysique });
    res.json({ profile: p });
  }),
);

/** Preview targets + flags for the review screen without completing. */
onboardingRouter.get(
  '/preview',
  ah(async (req, res) => {
    const p = await Profile.findOne({ userId: uid(req) }).lean();
    const parsed = onboardingSchema.safeParse(p ?? {});
    if (!parsed.success) throw badRequest('Finish all steps first', parsed.error.flatten().fieldErrors);
    const targets = computeTargets(parsed.data);
    res.json({ targets, riskFlags: assessRisk(parsed.data, targets), disclaimer: HEALTH_DISCLAIMER });
  }),
);

/** Validate everything, compute targets + risk flags, and mark onboarding complete. */
onboardingRouter.post(
  '/complete',
  ah(async (req, res) => {
    const p = await Profile.findOne({ userId: uid(req) }).lean();
    const parsed = onboardingSchema.safeParse(p ?? {});
    if (!parsed.success) throw badRequest('Some onboarding steps are incomplete', parsed.error.flatten().fieldErrors);
    const targets = computeTargets(parsed.data);
    const riskFlags = assessRisk(parsed.data, targets);
    await Profile.updateOne({ userId: uid(req) }, { targets, riskFlags, completedAt: new Date(), step: ONBOARDING_STEPS.length });
    await User.updateOne(
      { _id: uid(req) },
      { onboardingCompleted: true, goalPhysique: parsed.data.goal.goalPhysique, 'settings.units': parsed.data.body.units },
    );
    res.json({ targets, riskFlags, disclaimer: HEALTH_DISCLAIMER });
  }),
);
