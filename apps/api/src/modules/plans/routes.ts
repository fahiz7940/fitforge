import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, uid } from '../../middleware/auth';
import { aiLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { ah, oid } from '../../utils/async';
import { notFound } from '../../utils/AppError';
import { Plan } from './model';
import * as svc from './service';

export const plansRouter = Router();
plansRouter.use(requireAuth);

plansRouter.post(
  '/generate',
  aiLimiter,
  validate(z.object({ kinds: z.array(z.enum(['workout', 'meal'])).min(1).max(2).default(['workout', 'meal']) })),
  ah(async (req, res) => {
    res.status(201).json(await svc.generatePlans(uid(req), req.body.kinds));
  }),
);

plansRouter.get(
  '/active',
  ah(async (req, res) => {
    const plans = await Plan.find({ userId: uid(req), status: 'active' }).lean();
    res.json({ workout: plans.find((p) => p.kind === 'workout') ?? null, meal: plans.find((p) => p.kind === 'meal') ?? null });
  }),
);

plansRouter.get(
  '/history',
  ah(async (req, res) => {
    const items = await Plan.find({ userId: uid(req) }).select('kind status version source createdAt').sort({ createdAt: -1 }).limit(30).lean();
    res.json({ items });
  }),
);

plansRouter.get(
  '/:id/grocery-list',
  ah(async (req, res) => {
    const plan = await Plan.findOne({ _id: oid(req.params.id), userId: uid(req), kind: 'meal' }).select('data.groceryList').lean();
    if (!plan) throw notFound('Plan');
    res.json({ items: (plan.data as { groceryList: unknown[] }).groceryList });
  }),
);

const dayBody = z.object({ dayIndex: z.number().int().min(0).max(6) });

plansRouter.post(
  '/:id/regenerate-day',
  aiLimiter,
  validate(dayBody),
  ah(async (req, res) => {
    res.json(await svc.regenerateDay(uid(req), oid(req.params.id), req.body.dayIndex));
  }),
);

plansRouter.post(
  '/:id/regenerate-meal',
  validate(dayBody.extend({ mealIndex: z.number().int().min(0).max(5), swapName: z.string().max(80).optional() })),
  ah(async (req, res) => {
    res.json(await svc.regenerateMeal(uid(req), oid(req.params.id), req.body.dayIndex, req.body.mealIndex, req.body.swapName));
  }),
);

plansRouter.post(
  '/:id/swap-exercise',
  validate(dayBody.extend({ exIndex: z.number().int().min(0).max(12), replacement: z.string().max(80).optional() })),
  ah(async (req, res) => {
    res.json(await svc.swapExercise(uid(req), oid(req.params.id), req.body.dayIndex, req.body.exIndex, req.body.replacement));
  }),
);

plansRouter.post(
  '/checkin',
  validate(
    z.object({
      weightKg: z.coerce.number().min(30).max(300).optional(),
      difficulty: z.enum(['too_easy', 'right', 'too_hard']),
      adherence: z.coerce.number().min(0).max(100),
      energy: z.coerce.number().int().min(1).max(5),
    }),
  ),
  ah(async (req, res) => {
    res.json(await svc.weeklyCheckin(uid(req), req.body));
  }),
);
