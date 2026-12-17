import { Router } from 'express';
import { buddyPrefsSchema } from '@fitforge/shared';
import { requireAuth, uid } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { ah } from '../../utils/async';
import { cleanText } from '../../utils/text';
import { hiddenUserIds } from '../social/access';
import { Follow } from '../social/models';
import { AUTHOR_FIELDS, User } from '../users/model';
import { BuddyPrefs } from './model';

export const buddiesRouter = Router();
buddiesRouter.use(requireAuth);

buddiesRouter.get(
  '/prefs',
  ah(async (req, res) => {
    res.json({ prefs: await BuddyPrefs.findOne({ userId: uid(req) }).lean() });
  }),
);

buddiesRouter.put(
  '/prefs',
  validate(buddyPrefsSchema),
  ah(async (req, res) => {
    const me = await User.findById(uid(req)).select('goalPhysique').lean();
    const prefs = await BuddyPrefs.findOneAndUpdate(
      { userId: uid(req) },
      {
        ...req.body,
        city: cleanText(req.body.city),
        cityLower: cleanText(req.body.city).toLowerCase(),
        bio: cleanText(req.body.bio),
        interests: req.body.interests.map((i: string) => cleanText(i).toLowerCase()),
        goalPhysique: me?.goalPhysique ?? '',
      },
      { upsert: true, new: true, lean: true },
    );
    res.json({ prefs });
  }),
);

/** Scores visible buddies by shared goal, schedule overlap, shared interests and same city. */
buddiesRouter.get(
  '/matches',
  ah(async (req, res) => {
    const mine = await BuddyPrefs.findOne({ userId: uid(req) }).lean();
    if (!mine?.visible) return res.json({ items: [], needsSetup: true });
    const hidden = await hiddenUserIds(uid(req));
    const others = await BuddyPrefs.find({ visible: true, userId: { $ne: uid(req), $nin: hidden } }).limit(300).lean();
    const scored = others
      .map((o) => {
        const reasons: string[] = [];
        let score = 0;
        if (o.goalPhysique && o.goalPhysique === mine.goalPhysique) {
          score += 40;
          reasons.push('Same goal');
        }
        const sched = o.schedule.filter((s) => mine.schedule.includes(s));
        if (sched.length) {
          score += 15 * sched.length;
          reasons.push(`Trains ${sched[0].replace('_', ' ')}`);
        }
        const ints = o.interests.filter((i) => mine.interests.includes(i));
        if (ints.length) {
          score += 10 * ints.length;
          reasons.push(`Into ${ints.slice(0, 2).join(', ')}`);
        }
        if (o.cityLower && o.cityLower === mine.cityLower) {
          score += 30;
          reasons.push(`Also in ${o.city}`);
        }
        return { prefs: o, score: Math.min(100, score), reasons };
      })
      .filter((m) => m.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 30);
    const [users, follows] = await Promise.all([
      User.find({ _id: { $in: scored.map((s) => s.prefs.userId) } }).select(`${AUTHOR_FIELDS} goalPhysique`).lean(),
      Follow.find({ followerId: uid(req), followeeId: { $in: scored.map((s) => s.prefs.userId) } }).select('followeeId status').lean(),
    ]);
    const uMap = new Map(users.map((u) => [String(u._id), u]));
    const fMap = new Map(follows.map((f) => [String(f.followeeId), f.status]));
    res.json({
      items: scored
        .map((s) => ({
          user: uMap.get(String(s.prefs.userId)),
          score: s.score,
          reasons: s.reasons,
          city: s.prefs.city,
          schedule: s.prefs.schedule,
          interests: s.prefs.interests,
          bio: s.prefs.bio,
          viewerFollowing: fMap.get(String(s.prefs.userId)) ?? null,
        }))
        .filter((m) => m.user),
    });
  }),
);
