import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, uid } from '../../middleware/auth';
import { authLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { ah } from '../../utils/async';
import { badRequest } from '../../utils/AppError';
import { Session, VerificationToken } from '../auth/model';
import { clearRefreshCookie, verifyPassword } from '../auth/service';
import { BuddyPrefs } from '../buddies/model';
import { ChallengeEntry } from '../challenges/model';
import { Club, ClubMember } from '../clubs/model';
import { AIUsage, CoachMessage } from '../coach/model';
import { UserBadge, XPEvent } from '../gamification/model';
import { Notification } from '../notifications/model';
import { MealLog } from '../nutrition/model';
import { Profile } from '../onboarding/model';
import { Plan } from '../plans/model';
import { BodyMetric } from '../progress/model';
import { Block, Bookmark, Comment, Follow, Like, Post, Report, Story } from '../social/models';
import { PersonalRecord, WorkoutLog } from '../workouts/model';
import { User } from './model';

export const privacyRouter = Router();
privacyRouter.use(requireAuth);

/** GDPR data export: everything we store about the user as a single JSON download. */
privacyRouter.get(
  '/export',
  authLimiter,
  ah(async (req, res) => {
    const userId = uid(req);
    const [user, profile, plans, workouts, prs, metrics, meals, posts, comments, likes, bookmarks, following, followers, badges, xp, challenges, coach, clubs, buddy] =
      await Promise.all([
        User.findById(userId).lean(),
        Profile.findOne({ userId }).lean(),
        Plan.find({ userId }).lean(),
        WorkoutLog.find({ userId }).lean(),
        PersonalRecord.find({ userId }).lean(),
        BodyMetric.find({ userId }).lean(),
        MealLog.find({ userId }).lean(),
        Post.find({ authorId: userId }).lean(),
        Comment.find({ authorId: userId }).lean(),
        Like.find({ userId }).lean(),
        Bookmark.find({ userId }).lean(),
        Follow.find({ followerId: userId }).lean(),
        Follow.find({ followeeId: userId }).lean(),
        UserBadge.find({ userId }).lean(),
        XPEvent.find({ userId }).lean(),
        ChallengeEntry.find({ userId }).lean(),
        CoachMessage.find({ userId }).lean(),
        ClubMember.find({ userId }).lean(),
        BuddyPrefs.findOne({ userId }).lean(),
      ]);
    res.setHeader('Content-Disposition', `attachment; filename="fitforge-export-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json({
      exportedAt: new Date().toISOString(),
      account: user,
      profile, plans, workouts, personalRecords: prs, bodyMetrics: metrics, mealLogs: meals, posts, comments, likes, bookmarks,
      following, followers, badges, xpEvents: xp, challengeEntries: challenges, coachMessages: coach, clubMemberships: clubs, buddyPrefs: buddy,
    });
  }),
);

/** Permanent account deletion. Requires password (or typing the username for Google-only accounts). */
privacyRouter.post(
  '/delete-account',
  authLimiter,
  validate(z.object({ password: z.string().max(128).optional(), confirmUsername: z.string().max(40).optional() })),
  ah(async (req, res) => {
    const userId = uid(req);
    const user = await User.findById(userId).select('+passwordHash username');
    if (!user) throw badRequest('Account not found');
    if (user.passwordHash) {
      if (!req.body.password || !(await verifyPassword(user.passwordHash, req.body.password))) throw badRequest('Password is incorrect');
    } else if ((req.body.confirmUsername ?? '').toLowerCase() !== user.username.toLowerCase()) {
      throw badRequest('Type your username to confirm');
    }
    const myPosts = (await Post.find({ authorId: userId }).select('_id').lean()).map((p) => p._id);
    const follows = await Follow.find({ $or: [{ followerId: userId }, { followeeId: userId }], status: 'active' }).lean();
    // Fix counters on the other side of follow relationships.
    for (const f of follows) {
      if (String(f.followerId) === String(userId)) await User.updateOne({ _id: f.followeeId, 'stats.followers': { $gt: 0 } }, { $inc: { 'stats.followers': -1 } });
      else await User.updateOne({ _id: f.followerId, 'stats.following': { $gt: 0 } }, { $inc: { 'stats.following': -1 } });
    }
    const memberships = await ClubMember.find({ userId }).lean();
    for (const m of memberships) await Club.updateOne({ _id: m.clubId, memberCount: { $gt: 0 } }, { $inc: { memberCount: -1 } });
    await Promise.all([
      Profile.deleteMany({ userId }), Plan.deleteMany({ userId }), WorkoutLog.deleteMany({ userId }), PersonalRecord.deleteMany({ userId }),
      BodyMetric.deleteMany({ userId }), MealLog.deleteMany({ userId }), Post.deleteMany({ authorId: userId }),
      Comment.deleteMany({ $or: [{ authorId: userId }, { postId: { $in: myPosts } }] }), Like.deleteMany({ $or: [{ userId }, { targetId: { $in: myPosts } }] }),
      Bookmark.deleteMany({ $or: [{ userId }, { postId: { $in: myPosts } }] }), Follow.deleteMany({ $or: [{ followerId: userId }, { followeeId: userId }] }),
      Block.deleteMany({ $or: [{ userId }, { targetId: userId }] }), Story.deleteMany({ authorId: userId }), Report.deleteMany({ reporterId: userId }),
      Notification.deleteMany({ $or: [{ userId }, { actorId: userId }] }), UserBadge.deleteMany({ userId }), XPEvent.deleteMany({ userId }),
      ChallengeEntry.deleteMany({ userId }), CoachMessage.deleteMany({ userId }), AIUsage.deleteMany({ userId }), ClubMember.deleteMany({ userId }),
      BuddyPrefs.deleteMany({ userId }), Session.deleteMany({ userId }), VerificationToken.deleteMany({ userId }),
    ]);
    await User.deleteOne({ _id: userId });
    clearRefreshCookie(res);
    res.json({ ok: true });
  }),
);
