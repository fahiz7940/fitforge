import { Router } from 'express';
import { XP_RULES, bodyMetricSchema } from '@fitforge/shared';
import { requireAuth, uid } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { ah, oid } from '../../utils/async';
import { notFound } from '../../utils/AppError';
import { dayKey } from '../../utils/dates';
import { recordActivity } from '../gamification/service';
import { BodyMetric } from './model';

export const progressRouter = Router();
progressRouter.use(requireAuth);

progressRouter.get(
  '/metrics',
  ah(async (req, res) => {
    const days = Math.min(730, Math.max(7, Number(req.query.days) || 180));
    const items = await BodyMetric.find({ userId: uid(req), date: { $gte: new Date(Date.now() - days * 86400_000) } })
      .sort({ date: 1 })
      .limit(500)
      .lean();
    res.json({ items });
  }),
);

progressRouter.post(
  '/metrics',
  validate(bodyMetricSchema),
  ah(async (req, res) => {
    const m = await BodyMetric.create({ ...req.body, userId: uid(req), date: req.body.date ?? new Date() });
    const xp = await recordActivity(uid(req), 'metric', dayKey(), XP_RULES.metric);
    res.status(201).json({ metric: m.toObject(), xp });
  }),
);

progressRouter.delete(
  '/metrics/:id',
  ah(async (req, res) => {
    const r = await BodyMetric.deleteOne({ _id: oid(req.params.id), userId: uid(req) });
    if (!r.deletedCount) throw notFound('Entry');
    res.status(204).end();
  }),
);

/** Progress photos for the transformation timeline (oldest → newest). */
progressRouter.get(
  '/photos',
  ah(async (req, res) => {
    const items = await BodyMetric.find({ userId: uid(req), photoUrl: { $nin: [null, ''] } })
      .select('date photoUrl weightKg')
      .sort({ date: 1 })
      .limit(200)
      .lean();
    res.json({ items });
  }),
);
