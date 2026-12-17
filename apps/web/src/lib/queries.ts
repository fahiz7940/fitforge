import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, apiError } from './api';
import { useAuth } from './auth';
import { localDay } from './format';
import { celebrate } from './fx';
import { toast } from '@/components/ui/Toast';
import type { Badge, Challenge, LeaderRow, MealItem, MealPlan, Me, WorkoutPlan, XpResult } from './types';

/** Re-fetches the current user into the auth store (after XP, profile edits, etc.). */
export async function refreshMe() {
  try {
    const me = (await api.get<Me>('/users/me')).data;
    useAuth.getState().setUser(me);
  } catch {
    /* non-fatal */
  }
}

/** Shows XP / level-up / badge feedback and syncs the user. */
export function handleXp(xp?: XpResult | null) {
  if (!xp) return;
  if (xp.gained > 0) toast.xp(`+${xp.gained} XP`, xp.streak && xp.streak.current > 1 ? `🔥 ${xp.streak.current}-day streak` : undefined);
  if (xp.leveledUp) {
    celebrate('big');
    toast.xp(`Level up! You’re now level ${xp.level}`);
  }
  for (const b of xp.newBadges ?? []) {
    celebrate('small');
    toast.xp(`${b.icon} Badge unlocked`, b.name);
  }
  void refreshMe();
}

export interface Summary {
  xp: number;
  level: number;
  levelTitle: string;
  levelProgress: number;
  nextLevelXp: number;
  currentLevelXp: number;
  streak: { current: number; longest: number };
  stats: Me['stats'];
  badges: Badge[];
  recentXp: { source: string; amount: number; at: string }[];
}

export const useSummary = () => useQuery({ queryKey: ['summary'], queryFn: async () => (await api.get<Summary>('/gamification/summary')).data });

export const useActivePlans = () =>
  useQuery({ queryKey: ['plans', 'active'], queryFn: async () => (await api.get<{ workout: WorkoutPlan | null; meal: MealPlan | null }>('/plans/active')).data });

export interface TodayChallenge {
  challenge: Challenge | null;
  entry: { progress: number; completedAt?: string | null; proofPostId?: string } | null;
  top: LeaderRow[];
  rank: number | null;
  endsAt: string;
}
export const useTodayChallenge = () => useQuery({ queryKey: ['challenge', 'today'], queryFn: async () => (await api.get<TodayChallenge>('/challenges/today')).data });

export function useChallengeProgress() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, amount }: { id: string; amount: number }) =>
      (await api.post<{ entry: { progress: number }; completed: boolean; xp: XpResult | null; rank: number | null }>(`/challenges/${id}/progress`, { amount })).data,
    onSuccess: (d) => {
      if (d.completed) {
        celebrate('big');
        toast.success('Challenge complete! 🎉', 'Post your proof to the feed.');
      }
      handleXp(d.xp);
      qc.invalidateQueries({ queryKey: ['challenge'] });
    },
    onError: (e) => toast.error('Couldn’t log progress', apiError(e).message),
  });
}

export type LoggedMeal = Pick<MealItem, 'name' | 'kcal' | 'protein' | 'carbs' | 'fat'> & { source?: 'plan' | 'custom' };
export interface MealLogData {
  day: string;
  meals: LoggedMeal[];
  waterMl: number;
  targets: { kcal: number; protein: number; carbs: number; fat: number; waterMl: number } | null;
}
export const useMealLog = (day = localDay()) =>
  useQuery({ queryKey: ['meallog', day], queryFn: async () => (await api.get<MealLogData>(`/nutrition/logs/${day}`)).data });

export function useSaveMealLog(day = localDay()) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { meals: MealLogData['meals']; waterMl: number }) => (await api.put<{ xp: XpResult | null }>(`/nutrition/logs/${day}`, body)).data,
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: ['meallog', day] });
      const prev = qc.getQueryData<MealLogData>(['meallog', day]);
      if (prev) qc.setQueryData<MealLogData>(['meallog', day], { ...prev, ...body });
      return { prev };
    },
    onError: (e, _b, ctx) => {
      if (ctx?.prev) qc.setQueryData(['meallog', day], ctx.prev);
      toast.error('Couldn’t save', apiError(e).message);
    },
    onSuccess: (d) => handleXp(d.xp),
    onSettled: () => qc.invalidateQueries({ queryKey: ['nutrition-summary'] }),
  });
}

export interface WorkoutStats {
  weekly: { week: string; volume: number; sessions: number; minutes: number }[];
  activeDays: string[];
  totals: { sessions: number; volume: number; minutes: number };
}
export const useWorkoutStats = (days = 84) => useQuery({ queryKey: ['workout-stats', days], queryFn: async () => (await api.get<WorkoutStats>('/workouts/stats', { params: { days } })).data });

export interface Recap {
  from: string;
  to: string;
  workouts: number;
  minutes: number;
  volumeKg: number;
  prs: number;
  xp: number;
  streak: number;
  headline: string;
}
export const useRecap = () => useQuery({ queryKey: ['recap'], queryFn: async () => (await api.get<Recap>('/gamification/recap')).data });

/** Which plan day is "today": the next session after the ones already logged this week. */
export function todaysPlanIndex(plan: WorkoutPlan | null | undefined, activeDays: string[] = []): number {
  if (!plan) return 0;
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const mondayKey = localDay(monday);
  const doneThisWeek = activeDays.filter((d) => d >= mondayKey).length;
  return doneThisWeek % plan.data.daysPerWeek;
}

/** Plan week (1-4) based on how many weeks since the plan was created. */
export function currentPlanWeek(plan: WorkoutPlan | null | undefined): number {
  if (!plan) return 0;
  const weeks = Math.floor((Date.now() - new Date(plan.createdAt).getTime()) / (7 * 86400000));
  return weeks % 4;
}
