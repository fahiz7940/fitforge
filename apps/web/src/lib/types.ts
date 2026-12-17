/** Front-end view models mirroring API responses. */
export interface Author {
  _id: string;
  username: string;
  name: string;
  avatarUrl?: string;
  level?: number;
}

export interface Me {
  id: string;
  email: string;
  username: string;
  name: string;
  avatarUrl: string;
  bio: string;
  role: 'user' | 'admin';
  emailVerified: boolean;
  isPrivate: boolean;
  xp: number;
  level: number;
  streak: { current: number; longest: number; lastActiveDay: string };
  stats: { workouts: number; posts: number; followers: number; following: number; prs: number; challengesCompleted: number };
  settings: { units: 'metric' | 'imperial'; theme: 'dark' | 'light' | 'system'; weeklyRecap: boolean };
  goalPhysique: string;
  onboardingCompleted: boolean;
  hasPassword: boolean;
  createdAt: string;
}

export interface Media {
  url: string;
  type: 'image' | 'video';
  w?: number;
  h?: number;
}

export interface Post {
  _id: string;
  authorId: string;
  author: Author;
  media: Media[];
  caption: string;
  hashtags: string[];
  likeCount: number;
  commentCount: number;
  saveCount: number;
  viewerLiked: boolean;
  viewerSaved: boolean;
  challengeId?: string;
  createdAt: string;
}

export interface Comment {
  _id: string;
  postId: string;
  parentId: string | null;
  author: Author | null;
  body: string;
  likeCount: number;
  replyCount: number;
  viewerLiked: boolean;
  deletedAt?: string;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface XpResult {
  gained: number;
  xp: number;
  level: number;
  leveledUp: boolean;
  newBadges: { key: string; name: string; icon: string }[];
  streak?: { current: number; longest: number };
}

export interface PlanExercise {
  name: string;
  pattern: string;
  sets: number;
  reps: string;
  restSec: number;
  tempo: string;
  rpe: number;
  cue: string;
  substitutions: string[];
}
export interface PlanDay {
  day: number;
  title: string;
  focus: string;
  estMin: number;
  warmup: string[];
  cooldown: string[];
  exercises: PlanExercise[];
}
export interface WorkoutPlan {
  _id: string;
  kind: 'workout';
  source: 'ai' | 'rules';
  version: number;
  createdAt: string;
  lastCheckinAt?: string;
  disclaimers: string[];
  data: {
    name: string;
    overview: string;
    split: string;
    daysPerWeek: number;
    sessionMin: number;
    weeks: { week: number; focus: string; note: string; days: PlanDay[] }[];
    progression: string[];
    safetyNotes: string[];
  };
}
export interface MealItem {
  slot: string;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  prepMin: number;
  ingredients: { item: string; qty: number; unit: string }[];
  swaps: { name: string; kcal: number }[];
}
export interface MealPlan {
  _id: string;
  kind: 'meal';
  source: 'ai' | 'rules';
  version: number;
  createdAt: string;
  disclaimers: string[];
  data: {
    name: string;
    overview: string;
    targets: { kcal: number; protein: number; carbs: number; fat: number; waterMl: number };
    days: { day: number; label: string; meals: MealItem[]; totals: { kcal: number; protein: number; carbs: number; fat: number } }[];
    groceryList: { item: string; qty: number; unit: string }[];
    tips: string[];
  };
}

export interface Badge {
  key: string;
  name: string;
  description: string;
  icon: string;
  tier: 'bronze' | 'silver' | 'gold' | 'legend';
  earnedAt: string | null;
}

export interface Challenge {
  _id: string;
  title: string;
  description: string;
  type: string;
  target: number;
  unit: string;
  emoji: string;
  xpReward: number;
  day: string;
  status: string;
  participants: number;
  completions: number;
}

export interface LeaderRow {
  rank: number;
  progress?: number;
  xp?: number;
  completedAt?: string | null;
  user: Author;
}

export interface Notification {
  _id: string;
  type: string;
  text: string;
  actor: Author | null;
  post: { _id: string; thumb: string | null } | null;
  readAt: string | null;
  createdAt: string;
}
