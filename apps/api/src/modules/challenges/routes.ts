import { Router } from 'express';
import { challengeProgressSchema } from '@fitforge/shared';
import { requireAuth, uid } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { ah, oid } from '../../utils/async';
import { notFound } from '../../utils/AppError';
import { dayKey } from '../../utils/dates';
import { Follow } from '../social/models';
import { Challenge, ChallengeEntry } from './model';
import { ensureTodayChallenge, joinChallenge, leaderboard, logProgress, myRank } from './service';

export const challengesRouter = Router();
challengesRouter.use(requireAuth);

challengesRouter.get(
  '/today',
  ah(async (req, res) => {
    const c = (await Challenge.findOne({ day: dayKey(), status: 'live' }).lean()) ?? (await ensureTodayChallenge())?.toObject?.();
    if (!c) return res.json({ challenge: null });
    const [entry, top, rank] = await Promise.all([
      ChallengeEntry.findOne({ challengeId: c._id, userId: uid(req) }).lean(),
      leaderboard(c._id, { limit: 5 }),
      myRank(c._id, uid(req)),
    ]);
    const endsAt = new Date(`${c.day}T23:59:59.999Z`);
    res.json({ challenge: c, entry, top: top.items, rank, endsAt });
  }),
);

challengesRouter.post(
  '/:id/join',
  ah(async (req, res) => {
    res.json({ entry: await joinChallenge(oid(req.params.id), uid(req)) });
  }),
);

challengesRouter.post(
  '/:id/progress',
  validate(challengeProgressSchema),
  ah(async (req, res) => {
    res.json(await logProgress(oid(req.params.id), uid(req), req.body.amount));
  }),
);

challengesRouter.get(
  '/:id/leaderboard',
  ah(async (req, res) => {
    const id = oid(req.params.id);
    if (!(await Challenge.exists({ _id: id }))) throw notFound('Challenge');
    let userIds;
    if (req.query.scope === 'friends') {
      userIds = (await Follow.find({ followerId: uid(req), status: 'active' }).select('followeeId').lean()).map((f) => f.followeeId);
      userIds.push(uid(req));
    }
    const lb = await leaderboard(id, { userIds, offset: Number(req.query.offset) || 0, limit: Number(req.query.limit) || 20 });
    res.json({ ...lb, myRank: await myRank(id, uid(req)) });
  }),
);

/** Calendar: every challenge in a month plus whether you completed it. */
challengesRouter.get(
  '/history',
  ah(async (req, res) => {
    const month = /^\d{4}-\d{2}$/.test(String(req.query.month)) ? String(req.query.month) : dayKey().slice(0, 7);
    const challenges = await Challenge.find({ day: { $gte: `${month}-01`, $lte: `${month}-31` } })
      .select('title emoji day target unit xpReward participants completions status')
      .sort({ day: 1 })
      .lean();
    const entries = await ChallengeEntry.find({ userId: uid(req), challengeId: { $in: challenges.map((c) => c._id) } })
      .select('challengeId progress completedAt')
      .lean();
    const map = new Map(entries.map((e) => [String(e.challengeId), e]));
    res.json({
      month,
      items: challenges.map((c) => ({ ...c, entry: map.get(String(c._id)) ?? null })),
      completedTotal: await ChallengeEntry.countDocuments({ userId: uid(req), completedAt: { $ne: null } }),
    });
  }),
);
