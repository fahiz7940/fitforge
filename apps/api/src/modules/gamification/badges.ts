export interface BadgeUser {
  stats: { workouts: number; posts: number; followers: number; prs: number; challengesCompleted: number };
  streak: { longest: number };
  level: number;
}

export interface BadgeDef {
  key: string;
  name: string;
  description: string;
  icon: string;
  tier: 'bronze' | 'silver' | 'gold' | 'legend';
  test: (u: BadgeUser) => boolean;
}

/** Static badge catalogue. Criteria read denormalised counters on the user doc, so checks are O(1). */
export const BADGES: BadgeDef[] = [
  { key: 'first_rep', name: 'First Rep', description: 'Log your first workout', icon: '🏁', tier: 'bronze', test: (u) => u.stats.workouts >= 1 },
  { key: 'ten_down', name: 'Ten Down', description: 'Log 10 workouts', icon: '🔟', tier: 'silver', test: (u) => u.stats.workouts >= 10 },
  { key: 'iron_50', name: 'Iron Fifty', description: 'Log 50 workouts', icon: '🏋️', tier: 'gold', test: (u) => u.stats.workouts >= 50 },
  { key: 'centurion', name: 'Centurion', description: 'Log 100 workouts', icon: '🛡️', tier: 'legend', test: (u) => u.stats.workouts >= 100 },
  { key: 'streak_3', name: 'Warming Up', description: 'Hit a 3-day streak', icon: '🔥', tier: 'bronze', test: (u) => u.streak.longest >= 3 },
  { key: 'streak_7', name: 'On Fire', description: 'Hit a 7-day streak', icon: '☄️', tier: 'silver', test: (u) => u.streak.longest >= 7 },
  { key: 'streak_30', name: 'Unbreakable', description: 'Hit a 30-day streak', icon: '💎', tier: 'gold', test: (u) => u.streak.longest >= 30 },
  { key: 'first_pr', name: 'Record Breaker', description: 'Set your first personal record', icon: '🏆', tier: 'bronze', test: (u) => u.stats.prs >= 1 },
  { key: 'pr_10', name: 'PR Machine', description: 'Set 10 personal records', icon: '🚀', tier: 'silver', test: (u) => u.stats.prs >= 10 },
  { key: 'challenger', name: 'Challenger', description: 'Complete a daily challenge', icon: '⚡', tier: 'bronze', test: (u) => u.stats.challengesCompleted >= 1 },
  { key: 'challenge_7', name: 'Daily Grinder', description: 'Complete 7 daily challenges', icon: '🎯', tier: 'silver', test: (u) => u.stats.challengesCompleted >= 7 },
  { key: 'challenge_30', name: 'Relentless', description: 'Complete 30 daily challenges', icon: '👑', tier: 'gold', test: (u) => u.stats.challengesCompleted >= 30 },
  { key: 'first_post', name: 'Show & Tell', description: 'Share your first post', icon: '📸', tier: 'bronze', test: (u) => u.stats.posts >= 1 },
  { key: 'followers_10', name: 'Crew Forming', description: 'Reach 10 followers', icon: '🤝', tier: 'silver', test: (u) => u.stats.followers >= 10 },
  { key: 'followers_100', name: 'Influencer', description: 'Reach 100 followers', icon: '🌟', tier: 'gold', test: (u) => u.stats.followers >= 100 },
  { key: 'level_5', name: 'Level 5', description: 'Reach level 5', icon: '⭐', tier: 'silver', test: (u) => u.level >= 5 },
  { key: 'level_10', name: 'Level 10', description: 'Reach level 10', icon: '🌠', tier: 'gold', test: (u) => u.level >= 10 },
];

export const BADGE_MAP = new Map(BADGES.map((b) => [b.key, b]));
