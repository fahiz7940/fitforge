import { Router } from 'express';
import { z } from 'zod';
import { challengeSchema } from '@fitforge/shared';
import { requireAuth, requireRole, uid } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { ah, oid } from '../../utils/async';
import { notFound } from '../../utils/AppError';
import { dayKey } from '../../utils/dates';
import { cleanText } from '../../utils/text';
import { Challenge } from '../challenges/model';
import { Comment, Post, Report, Story } from '../social/models';
import { AUTHOR_FIELDS, User } from '../users/model';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get(
  '/stats',
  ah(async (_req, res) => {
    const since = new Date(Date.now() - 7 * 86400_000);
    const [users, newUsers, posts, openReports, active] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ createdAt: { $gte: since } }),
      Post.countDocuments(),
      Report.countDocuments({ status: 'open' }),
      User.countDocuments({ lastSeenAt: { $gte: since } }),
    ]);
    res.json({ users, newUsers, posts, openReports, weeklyActive: active });
  }),
);

/* ----- Challenge pool & schedule ----- */
adminRouter.get(
  '/challenges',
  ah(async (req, res) => {
    const status = ['pool', 'scheduled', 'live', 'ended'].includes(String(req.query.status)) ? String(req.query.status) : undefined;
    const items = await Challenge.find(status ? { status } : {}).sort({ day: -1, createdAt: -1 }).limit(200).lean();
    res.json({ items });
  }),
);

adminRouter.post(
  '/challenges',
  validate(challengeSchema),
  ah(async (req, res) => {
    const { date, ...rest } = req.body;
    const doc = await Challenge.create({
      ...rest,
      title: cleanText(rest.title),
      description: cleanText(rest.description),
      createdBy: uid(req),
      ...(date ? { day: date, status: date === dayKey() ? 'live' : 'scheduled' } : { status: 'pool' }),
    });
    res.status(201).json(doc.toObject());
  }),
);

adminRouter.patch(
  '/challenges/:id',
  validate(challengeSchema.partial()),
  ah(async (req, res) => {
    const { date, ...rest } = req.body;
    const update: Record<string, unknown> = { ...rest };
    if (date !== undefined) Object.assign(update, date ? { day: date, status: date === dayKey() ? 'live' : 'scheduled' } : { $unset: { day: 1 }, status: 'pool' });
    const doc = await Challenge.findByIdAndUpdate(oid(req.params.id), update, { new: true }).lean();
    if (!doc) throw notFound('Challenge');
    res.json(doc);
  }),
);

adminRouter.delete(
  '/challenges/:id',
  ah(async (req, res) => {
    const c = await Challenge.findById(oid(req.params.id));
    if (!c) throw notFound('Challenge');
    if (c.status === 'live' || c.status === 'ended') {
      c.status = 'ended';
      await c.save();
    } else await c.deleteOne();
    res.status(204).end();
  }),
);

/* ----- Moderation ----- */
adminRouter.get(
  '/reports',
  ah(async (req, res) => {
    const status = ['open', 'actioned', 'dismissed'].includes(String(req.query.status)) ? String(req.query.status) : 'open';
    const reports = await Report.find({ status }).sort({ createdAt: -1 }).limit(100).lean();
    const ids = (t: string) => reports.filter((r) => r.targetType === t).map((r) => r.targetId);
    const [reporters, posts, comments, users] = await Promise.all([
      User.find({ _id: { $in: reports.map((r) => r.reporterId) } }).select(AUTHOR_FIELDS).lean(),
      Post.find({ _id: { $in: ids('post') } }).select('caption media authorId hiddenAt').lean(),
      Comment.find({ _id: { $in: ids('comment') } }).select('body authorId').lean(),
      User.find({ _id: { $in: ids('user') } }).select(AUTHOR_FIELDS).lean(),
    ]);
    const rMap = new Map(reporters.map((u) => [String(u._id), u]));
    const tMap = new Map<string, unknown>([...posts, ...comments, ...users].map((t) => [String(t._id), t]));
    res.json({ items: reports.map((r) => ({ ...r, reporter: rMap.get(String(r.reporterId)), target: tMap.get(String(r.targetId)) ?? null })) });
  }),
);

adminRouter.post(
  '/reports/:id/resolve',
  validate(z.object({ action: z.enum(['dismiss', 'hide', 'delete']) })),
  ah(async (req, res) => {
    const r = await Report.findById(oid(req.params.id));
    if (!r) throw notFound('Report');
    if (req.body.action !== 'dismiss') {
      if (r.targetType === 'post') {
        if (req.body.action === 'hide') await Post.updateOne({ _id: r.targetId }, { hiddenAt: new Date() });
        else await Post.deleteOne({ _id: r.targetId });
      } else if (r.targetType === 'comment') {
        await Comment.updateOne({ _id: r.targetId }, { deletedAt: new Date(), body: '' });
      } else if (r.targetType === 'story') {
        await Story.deleteOne({ _id: r.targetId });
      }
    }
    r.status = req.body.action === 'dismiss' ? 'dismissed' : 'actioned';
    r.handledBy = uid(req);
    await r.save();
    // Resolve duplicate reports for the same target in one go.
    await Report.updateMany({ targetId: r.targetId, status: 'open' }, { status: r.status, handledBy: uid(req) });
    res.json({ ok: true });
  }),
);
