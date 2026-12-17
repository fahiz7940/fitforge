import { Router } from 'express';
import { reportSchema } from '@fitforge/shared';
import { requireAuth, uid } from '../../middleware/auth';
import { writeLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { ah, oid } from '../../utils/async';
import { cursorFilter, page, parseLimit } from '../../utils/cursor';
import { cleanText, escapeRegex } from '../../utils/text';
import { User } from '../users/model';
import { hiddenUserIds, hydratePosts } from './access';
import { Post, Report } from './models';

export const exploreRouter = Router();
exploreRouter.use(requireAuth);

async function excludedAuthors(me: ReturnType<typeof uid>) {
  const hidden = await hiddenUserIds(me);
  const privateIds = (await User.find({ isPrivate: true, _id: { $ne: me } }).select('_id').lean()).map((u) => u._id);
  return [...hidden, ...privateIds];
}

/** Trending hashtags (7 days) + a grid of top public posts. */
exploreRouter.get(
  '/',
  ah(async (req, res) => {
    const since = new Date(Date.now() - 7 * 86400_000);
    const exclude = await excludedAuthors(uid(req));
    const [tags, top] = await Promise.all([
      Post.aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: { $gte: since }, hiddenAt: null } },
        { $unwind: '$hashtags' },
        { $group: { _id: '$hashtags', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 12 },
      ]),
      Post.find({ authorId: { $nin: exclude }, hiddenAt: null, createdAt: { $gte: new Date(Date.now() - 30 * 86400_000) } })
        .sort({ likeCount: -1, commentCount: -1, createdAt: -1 })
        .limit(24)
        .lean(),
    ]);
    res.json({ trending: tags.map((t) => ({ tag: t._id, count: t.count })), posts: await hydratePosts(top, uid(req)) });
  }),
);

exploreRouter.get(
  '/tags/:tag',
  ah(async (req, res) => {
    const tag = String(req.params.tag).toLowerCase().slice(0, 40);
    const limit = parseLimit(req.query.limit, 18);
    const exclude = await excludedAuthors(uid(req));
    const docs = await Post.find({ hashtags: tag, authorId: { $nin: exclude }, hiddenAt: null, ...cursorFilter(req.query.cursor) })
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean();
    const { items, nextCursor } = page(docs, limit);
    res.json({ tag, count: await Post.countDocuments({ hashtags: tag, hiddenAt: null }), items: await hydratePosts(items, uid(req)), nextCursor });
  }),
);

exploreRouter.get(
  '/tags',
  ah(async (req, res) => {
    const q = String(req.query.q ?? '').toLowerCase().replace(/^#/, '').slice(0, 40);
    if (!q) return res.json({ items: [] });
    const items = await Post.aggregate<{ _id: string; count: number }>([
      { $match: { hashtags: { $regex: `^${escapeRegex(q)}` } } },
      { $unwind: '$hashtags' },
      { $match: { hashtags: { $regex: `^${escapeRegex(q)}` } } },
      { $group: { _id: '$hashtags', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);
    res.json({ items: items.map((t) => ({ tag: t._id, count: t.count })) });
  }),
);

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

reportsRouter.post(
  '/',
  writeLimiter,
  validate(reportSchema),
  ah(async (req, res) => {
    await Report.updateOne(
      { reporterId: uid(req), targetId: oid(req.body.targetId, 'targetId') },
      { $setOnInsert: { targetType: req.body.targetType, reason: req.body.reason, note: cleanText(req.body.note), status: 'open' } },
      { upsert: true },
    );
    res.status(201).json({ ok: true, message: 'Thanks. Our team will review this report.' });
  }),
);
