/** XP curve: each level needs a bit more than the previous one. Level 1 starts at 0 XP. */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  // cumulative: 100, 250, 450, 700, ... (50 * n * (n+1) - 0)
  const n = level - 1;
  return 50 * n * (n + 1);
}

export function levelFromXp(xp: number): { level: number; current: number; next: number; progress: number } {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const current = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, current, next, progress: (xp - current) / (next - current) };
}

export const LEVEL_TITLES = ['Rookie', 'Grinder', 'Iron Regular', 'Beast', 'Titan', 'Legend', 'Mythic'];
export function levelTitle(level: number): string {
  return LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.floor((level - 1) / 5))];
}

export const XP_RULES = {
  workout: 50,
  pr: 25,
  mealLogDay: 10,
  waterGoal: 10,
  metric: 10,
  post: 15,
  challengeJoin: 5,
  dailyStreakBonus: 5,
} as const;
