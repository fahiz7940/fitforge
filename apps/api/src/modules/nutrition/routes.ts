import { Router } from 'express';
import { XP_RULES, mealLogSchema } from '@fitforge/shared';
import { requireAuth, uid } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { ah } from '../../utils/async';
import { badRequest } from '../../utils/AppError';
import { isDayKey } from '../../utils/dates';
import { cleanText } from '../../utils/text';
import { recordActivity } from '../gamification/service';
import { Plan } from '../plans/model';
import { MealLog } from './model';

export const nutritionRouter = Router();
nutritionRouter.use(requireAuth);

const dayParam = (raw: string) => {
  if (!isDayKey(raw)) throw badRequest('Day must be YYYY-MM-DD');
  return raw;
};

nutritionRouter.get(
  '/logs/:day',
  ah(async (req, res) => {
    const day = dayParam(req.params.day);
    const [log, plan] = await Promise.all([
      MealLog.findOne({ userId: uid(req), day }).lean(),
      Plan.findOne({ userId: uid(req), kind: 'meal', status: 'active' }).select('targets').lean(),
    ]);
    res.json({ day, meals: log?.meals ?? [], waterMl: log?.waterMl ?? 0, targets: plan?.targets ?? null });
  }),
);

nutritionRouter.put(
  '/logs/:day',
  validate(mealLogSchema),
  ah(async (req, res) => {
    const day = dayParam(req.params.day);
    const meals = req.body.meals.map((m: { name: string }) => ({ ...m, name: cleanText(m.name) }));
    const log = await MealLog.findOneAndUpdate(
      { userId: uid(req), day },
      { meals, waterMl: req.body.waterMl },
      { upsert: true, new: true, lean: true },
    );
    let xp = null;
    if (meals.length) xp = await recordActivity(uid(req), 'meal_log', day, XP_RULES.mealLogDay);
    const plan = await Plan.findOne({ userId: uid(req), kind: 'meal', status: 'active' }).select('targets').lean();
    const waterTarget = plan?.targets?.waterMl ?? 2500;
    if (req.body.waterMl >= waterTarget) xp = await recordActivity(uid(req), 'water_goal', day, XP_RULES.waterGoal);
    res.json({ log, xp });
  }),
);

/** Daily totals for the last N days (charts + adherence). */
nutritionRouter.get(
  '/summary',
  ah(async (req, res) => {
    const days = Math.min(90, Math.max(7, Number(req.query.days) || 14));
    const since = new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
    const logs = await MealLog.find({ userId: uid(req), day: { $gte: since } }).sort({ day: 1 }).lean();
    res.json({
      items: logs.map((l) => ({
        day: l.day,
        kcal: l.meals.reduce((s, m) => s + (m.kcal ?? 0), 0),
        protein: l.meals.reduce((s, m) => s + (m.protein ?? 0), 0),
        waterMl: l.waterMl,
      })),
    });
  }),
);
