import type { Types } from 'mongoose';
import { XP_RULES, levelFromXp, levelTitle } from '@fitforge/shared';
import { addDays, dayKey } from '../../utils/dates';
import { notify } from '../notifications/service';
import { User, type UserDoc } from '../users/model';
import { BADGES, BADGE_MAP } from './badges';
import { UserBadge, XPEvent } from './model';

export interface XpResult {
  gained: number;
  xp: number;
  level: number;
  leveledUp: boolean;
  newBadges: { key: string; name: string; icon: string }[];
  streak?: { current: number; longest: number };
}

/** Idempotent XP award: the same (source, refId) pays out once. Handles level-ups. */
export async function awardXp(userId: Types.ObjectId, source: string, refId: string, amount: number): Promise<{ gained: number; leveledUp: boolean }> {
  try {
    await XPEvent.create({ userId, source, refId, amount });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return { gained: 0, leveledUp: false };
    throw err;
  }
  const user = await User.findByIdAndUpdate(userId, { $inc: { xp: amount } }, { new: true, lean: true });
  if (!user) return { gained: 0, leveledUp: false };
  const { level } = levelFromXp(user.xp);
  if (level > user.level) {
    await User.updateOne({ _id: userId }, { level });
    await notify(userId, { type: 'level', text: `Level up! You reached level ${level} (${levelTitle(level)}).` });
    return { gained: amount, leveledUp: true };
  }
  return { gained: amount, leveledUp: false };
}

/** Counts today as an active day. Consecutive days grow the streak; a gap resets it to 1. */
export async function touchStreak(userId: Types.ObjectId, today = dayKey()): Promise<{ current: number; longest: number }> {
  const user = await User.findById(userId).select('streak').lean();
  if (!user) return { current: 0, longest: 0 };
  const s = user.streak ?? { current: 0, longest: 0, lastActiveDay: '' };
  if (s.lastActiveDay === today) return { current: s.current, longest: s.longest };
  const current = s.lastActiveDay === addDays(today, -1) ? s.current + 1 : 1;
  const longest = Math.max(s.longest, current);
  await User.updateOne({ _id: userId }, { streak: { current, longest, lastActiveDay: today } });
  if (current > 1) await awardXp(userId, 'streak', today, XP_RULES.dailyStreakBonus * Math.min(current, 10));
  return { current, longest };
}

/** Awards any newly satisfied badges. */
export async function checkBadges(userId: Types.ObjectId): Promise<{ key: string; name: string; icon: string }[]> {
  const user = (await User.findById(userId).lean()) as UserDoc | null;
  if (!user) return [];
  const s = user.stats ?? ({} as NonNullable<UserDoc['stats']>);
  const subject = {
    stats: {
      workouts: s.workouts ?? 0, posts: s.posts ?? 0, followers: s.followers ?? 0, prs: s.prs ?? 0, challengesCompleted: s.challengesCompleted ?? 0,
    },
    streak: { longest: user.streak?.longest ?? 0 },
    level: user.level ?? 1,
  };
  const owned = new Set((await UserBadge.find({ userId }).select('key').lean()).map((b) => b.key));
  const earned: { key: string; name: string; icon: string }[] = [];
  for (const b of BADGES) {
    if (owned.has(b.key) || !b.test(subject)) continue;
    try {
      await UserBadge.create({ userId, key: b.key });
      earned.push({ key: b.key, name: b.name, icon: b.icon });
      await notify(userId, { type: 'badge', text: `${b.icon} Badge unlocked: ${b.name}. ${b.description}.` });
    } catch {
      /* race: already awarded */
    }
  }
  return earned;
}

/** Convenience: award XP + streak + badges for an activity and return a client-friendly summary. */
export async function recordActivity(userId: Types.ObjectId, source: string, refId: string, amount: number): Promise<XpResult> {
  const { gained, leveledUp } = await awardXp(userId, source, refId, amount);
  const streak = await touchStreak(userId);
  const newBadges = await checkBadges(userId);
  const user = await User.findById(userId).select('xp level').lean();
  return { gained, xp: user?.xp ?? 0, level: user?.level ?? 1, leveledUp, newBadges, streak };
}

export function badgeCatalogue(ownedKeys: Map<string, Date>) {
  return BADGES.map((b) => ({
    key: b.key,
    name: b.name,
    description: b.description,
    icon: b.icon,
    tier: b.tier,
    earnedAt: ownedKeys.get(b.key) ?? null,
  }));
}

export { BADGE_MAP };
