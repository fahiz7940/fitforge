import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, uid } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { ah } from '../../utils/async';
import { cursorFilter, page, parseLimit } from '../../utils/cursor';
import { AUTHOR_FIELDS, User } from '../users/model';
import { Post } from '../social/models';
import { Notification } from './model';
import { unreadCount } from './service';

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

notificationsRouter.get(
  '/',
  ah(async (req, res) => {
    const limit = parseLimit(req.query.limit, 25);
    const docs = await Notification.find({ userId: uid(req), ...cursorFilter(req.query.cursor) })
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean();
    const { items, nextCursor } = page(docs, limit);
    // Batch-hydrate actors and post thumbnails (no N+1).
    const actorIds = [...new Set(items.map((n) => String(n.actorId)).filter((x) => x !== 'undefined'))];
    const postIds = [...new Set(items.map((n) => String(n.postId)).filter((x) => x !== 'undefined' && x !== 'null'))];
    const [actors, posts] = await Promise.all([
      User.find({ _id: { $in: actorIds } }).select(AUTHOR_FIELDS).lean(),
      Post.find({ _id: { $in: postIds } }).select('_id media').lean(),
    ]);
    const aMap = new Map(actors.map((a) => [String(a._id), a]));
    const pMap = new Map(posts.map((p) => [String(p._id), { _id: p._id, thumb: p.media?.[0]?.url ?? null }]));
    res.json({
      items: items.map((n) => ({ ...n, actor: n.actorId ? aMap.get(String(n.actorId)) ?? null : null, post: n.postId ? pMap.get(String(n.postId)) ?? null : null })),
      nextCursor,
    });
  }),
);

notificationsRouter.get(
  '/unread-count',
  ah(async (req, res) => {
    res.json({ count: await unreadCount(uid(req)) });
  }),
);

notificationsRouter.post(
  '/read',
  validate(z.object({ ids: z.array(z.string().regex(/^[a-f0-9]{24}$/)).max(100).optional() })),
  ah(async (req, res) => {
    const filter: Record<string, unknown> = { userId: uid(req), readAt: null };
    if (req.body.ids?.length) filter._id = { $in: req.body.ids };
    await Notification.updateMany(filter, { readAt: new Date() });
    res.json({ ok: true });
  }),
);
