import { Router } from 'express';
import { levelFromXp, levelTitle } from '@fitforge/shared';
import { requireAuth, uid } from '../../middleware/auth';
import { ah } from '../../utils/async';
import { AUTHOR_FIELDS, User } from '../users/model';
import { Follow } from '../social/models';
import { UserBadge, XPEvent } from './model';
import { buildRecap } from './recap';
import { badgeCatalogue } from './service';

export const gamificationRouter = Router();
gamificationRouter.use(requireAuth);

gamificationRouter.get(
  '/summary',
  ah(async (req, res) => {
    const [user, owned, recent] = await Promise.all([
      User.findById(uid(req)).select('xp level streak stats').lean(),
      UserBadge.find({ userId: uid(req) }).lean(),
      XPEvent.find({ userId: uid(req) }).sort({ createdAt: -1 }).limit(15).lean(),
    ]);
    const lv = levelFromXp(user?.xp ?? 0);
    res.json({
      xp: user?.xp ?? 0,
      level: lv.level,
      levelTitle: levelTitle(lv.level),
      levelProgress: lv.progress,
      nextLevelXp: lv.next,
      currentLevelXp: lv.current,
      streak: user?.streak,
      stats: user?.stats,
      badges: badgeCatalogue(new Map(owned.map((b) => [b.key, b.earnedAt]))),
      recentXp: recent.map((e) => ({ source: e.source, amount: e.amount, at: e.createdAt })),
    });
  }),
);

gamificationRouter.get(
  '/recap',
  ah(async (req, res) => {
    res.json(await buildRecap(uid(req)));
  }),
);

/** Weekly XP leaderboard, global or among people you follow (+ you). */
gamificationRouter.get(
  '/leaderboard',
  ah(async (req, res) => {
    const since = new Date(Date.now() - 7 * 86400_000);
    const match: Record<string, unknown> = { createdAt: { $gte: since } };
    if (req.query.scope === 'friends') {
      const ids = (await Follow.find({ followerId: uid(req), status: 'active' }).select('followeeId').lean()).map((f) => f.followeeId);
      match.userId = { $in: [...ids, uid(req)] };
    }
    const rows = await XPEvent.aggregate<{ _id: unknown; xp: number }>([
      { $match: match },
      { $group: { _id: '$userId', xp: { $sum: '$amount' } } },
      { $sort: { xp: -1 } },
      { $limit: 50 },
    ]);
    const users = await User.find({ _id: { $in: rows.map((r) => r._id) } }).select(AUTHOR_FIELDS).lean();
    const map = new Map(users.map((u) => [String(u._id), u]));
    res.json({ items: rows.map((r, i) => ({ rank: i + 1, xp: r.xp, user: map.get(String(r._id)) })).filter((r) => r.user) });
  }),
);
