import type { Types } from 'mongoose';
import { logger } from '../../config/logger';
import { emitTo } from '../../realtime/io';
import { badRequest, notFound } from '../../utils/AppError';
import { addDays, dayKey } from '../../utils/dates';
import { recordActivity } from '../gamification/service';
import { notify } from '../notifications/service';
import { AUTHOR_FIELDS, User } from '../users/model';
import { Challenge, ChallengeEntry } from './model';
import { DEFAULT_POOL } from './pool';

/** Seeds the pool once, then makes sure today's challenge exists (idempotent; safe to call on every boot). */
export async function ensureTodayChallenge(day = dayKey()) {
  if ((await Challenge.countDocuments({ status: 'pool' })) === 0) {
    await Challenge.insertMany(DEFAULT_POOL.map((c) => ({ ...c, status: 'pool' })));
    logger.info('Seeded challenge pool');
  }
  // End yesterday's (and any stale) live challenges.
  await Challenge.updateMany({ status: 'live', day: { $lt: day } }, { status: 'ended' });

  const existing = await Challenge.findOne({ day });
  if (existing) {
    if (existing.status === 'scheduled') {
      existing.status = 'live';
      await existing.save();
    }
    return existing;
  }
  // Choose a pool challenge not used in the last 14 days, least recently used first.
  const cutoff = addDays(day, -14);
  const candidates = await Challenge.find({ status: 'pool', $or: [{ lastUsedDay: null }, { lastUsedDay: { $lt: cutoff } }] })
    .sort({ lastUsedDay: 1 })
    .limit(10)
    .lean();
  const pool = candidates.length ? candidates : await Challenge.find({ status: 'pool' }).sort({ lastUsedDay: 1 }).limit(5).lean();
  if (!pool.length) return null;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  try {
    const live = await Challenge.create({
      title: pick.title, description: pick.description, type: pick.type, target: pick.target, unit: pick.unit,
      emoji: pick.emoji, xpReward: pick.xpReward, day, status: 'live', poolId: pick._id,
    });
    await Challenge.updateOne({ _id: pick._id }, { lastUsedDay: day });
    logger.info({ day, title: live.title }, 'Published daily challenge');
    return live;
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return Challenge.findOne({ day }); // another instance won the race
    throw err;
  }
}

export async function leaderboard(challengeId: Types.ObjectId, opts: { userIds?: Types.ObjectId[]; offset?: number; limit?: number } = {}) {
  const filter: Record<string, unknown> = { challengeId, progress: { $gt: 0 } };
  if (opts.userIds) filter.userId = { $in: opts.userIds };
  const limit = Math.min(50, opts.limit ?? 20);
  const offset = Math.max(0, opts.offset ?? 0);
  const entries = await ChallengeEntry.find(filter)
    .sort({ progress: -1, completedAt: 1, _id: 1 })
    .skip(offset)
    .limit(limit + 1)
    .select('userId progress completedAt')
    .lean();
  const hasMore = entries.length > limit;
  const slice = entries.slice(0, limit);
  const users = await User.find({ _id: { $in: slice.map((e) => e.userId) } }).select(AUTHOR_FIELDS).lean();
  const map = new Map(users.map((u) => [String(u._id), u]));
  return {
    items: slice.map((e, i) => ({ rank: offset + i + 1, progress: e.progress, completedAt: e.completedAt ?? null, user: map.get(String(e.userId)) })).filter((r) => r.user),
    nextOffset: hasMore ? offset + limit : null,
  };
}

export async function myRank(challengeId: Types.ObjectId, userId: Types.ObjectId) {
  const mine = await ChallengeEntry.findOne({ challengeId, userId }).lean();
  if (!mine || mine.progress <= 0) return null;
  const ahead = await ChallengeEntry.countDocuments({
    challengeId,
    $or: [
      { progress: { $gt: mine.progress } },
      ...(mine.completedAt ? [{ progress: mine.progress, completedAt: { $lt: mine.completedAt } }] : []),
    ],
  });
  return ahead + 1;
}

export async function joinChallenge(challengeId: Types.ObjectId, userId: Types.ObjectId) {
  const c = await Challenge.findById(challengeId).lean();
  if (!c || c.status !== 'live') throw notFound('Live challenge');
  const res = await ChallengeEntry.updateOne(
    { challengeId, userId },
    { $setOnInsert: { day: c.day, progress: 0 } },
    { upsert: true },
  );
  if (res.upsertedCount) {
    await Challenge.updateOne({ _id: challengeId }, { $inc: { participants: 1 } });
    await recordActivity(userId, 'challenge_join', String(challengeId), 5);
  }
  return ChallengeEntry.findOne({ challengeId, userId }).lean();
}

export async function logProgress(challengeId: Types.ObjectId, userId: Types.ObjectId, amount: number) {
  const c = await Challenge.findById(challengeId).lean();
  if (!c || c.status !== 'live') throw badRequest('This challenge is no longer live');
  await joinChallenge(challengeId, userId);
  const cap = c.target * 5; // generous cap to block silly numbers
  const entry = await ChallengeEntry.findOneAndUpdate(
    { challengeId, userId, progress: { $lt: cap } },
    { $inc: { progress: amount } },
    { new: true },
  );
  if (!entry) throw badRequest('Progress is already maxed out for today');
  if (entry.progress > cap) {
    entry.progress = cap;
    await entry.save();
  }
  let completed = false;
  let xp = null;
  if (entry.progress >= c.target && !entry.completedAt) {
    const updated = await ChallengeEntry.findOneAndUpdate({ _id: entry._id, completedAt: null }, { completedAt: new Date() }, { new: true });
    if (updated) {
      completed = true;
      entry.completedAt = updated.completedAt;
      await Challenge.updateOne({ _id: challengeId }, { $inc: { completions: 1 } });
      await User.updateOne({ _id: userId }, { $inc: { 'stats.challengesCompleted': 1 } });
      xp = await recordActivity(userId, 'challenge', String(challengeId), c.xpReward);
      await notify(userId, { type: 'challenge', text: `${c.emoji} You crushed today's challenge: ${c.title}! +${c.xpReward} XP` });
    }
  }
  const top = await leaderboard(challengeId, { limit: 10 });
  emitTo(`challenge:${challengeId}`, 'leaderboard:update', { challengeId, top: top.items });
  return { entry: entry.toObject(), completed, xp, rank: await myRank(challengeId, userId) };
}
