import { detectTopic, localEnabled } from './local';
import { Challenge, ChallengeEntry } from '../challenges/model';
import { dayKey } from '../../utils/dates';
import { Router } from 'express';
import { coachMessageSchema, LABELS } from '@fitforge/shared';
import { getAI, takeAIQuota } from '../../ai';
import { logger } from '../../config/logger';
import { requireAuth, uid } from '../../middleware/auth';
import { aiLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { ah } from '../../utils/async';
import { Profile } from '../onboarding/model';
import { Plan } from '../plans/model';
import type { MealPlanData, WorkoutPlanData } from '../plans/types';
import { User } from '../users/model';
import { WorkoutLog } from '../workouts/model';
import { CoachMessage } from './model';
import { ruleBasedReply } from './rules';

export const coachRouter = Router();
coachRouter.use(requireAuth);

coachRouter.get('/mode', (_req, res) => {
  res.json({ mode: getAI() ? 'Claude' : localEnabled ? 'Local AI + plan data' : 'Plan-based answers' });
});

coachRouter.get(
  '/messages',
  ah(async (req, res) => {
    const items = await CoachMessage.find({ userId: uid(req) }).sort({ createdAt: -1 }).limit(60).lean();
    res.json({ items: items.reverse() });
  }),
);

coachRouter.delete(
  '/messages',
  ah(async (req, res) => {
    await CoachMessage.deleteMany({ userId: uid(req) });
    res.status(204).end();
  }),
);

/** Builds a compact, privacy-safe context about the user's plan and recent training for the coach. */
async function coachContext(userId: ReturnType<typeof uid>) {
  const [user, profile, plans, recent] = await Promise.all([
    User.findById(userId).select('name streak level stats').lean(),
    Profile.findOne({ userId }).lean(),
    Plan.find({ userId, status: 'active' }).lean(),
    WorkoutLog.find({ userId }).sort({ date: -1 }).limit(5).select('title date volumeKg durationMin').lean(),
  ]);
  const active = plans.find((p) => p.kind === 'workout');
  const workout = active?.data as WorkoutPlanData | undefined;
  const monday = new Date();
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const start = [monday.getFullYear(), String(monday.getMonth()+1).padStart(2, '0'), String(monday.getDate()).padStart(2, '0')].join('-');
  const dates = await WorkoutLog.find({userId, date: {$gte: new Date(start)}}).select('date').lean();
  const nextDay = new Set(dates.map(r => r.date.toISOString().slice(0,10))).size % (workout?.daysPerWeek || 1);
  const week = active && workout ? Math.floor((Date.now() - active.createdAt.getTime()) / 604800000) % workout.weeks.length : 0;
  const meal = plans.find((p) => p.kind === 'meal')?.data as MealPlanData | undefined;
  return {
    user,
    recent, nextDay, week,
    profile,
    workout,
    meal,
    text: [
      `Athlete: ${user?.name}, level ${user?.level}, current streak ${user?.streak?.current ?? 0} days, ${user?.stats?.workouts ?? 0} workouts logged.`,
      profile?.goal ? `Goal: ${LABELS[profile.goal.goalPhysique] ?? profile.goal.goalPhysique}.` : '',
      profile?.body ? `Body: ${profile.body.age} y, ${profile.body.weightKg} kg → ${profile.body.targetKg} kg.` : '',
      profile?.training ? `Training: ${profile.training.experience}, ${profile.training.daysPerWeek} d/wk, ${profile.training.equipment}, injuries: ${profile.training.injuries || 'none'}.` : '',
      profile?.nutrition ? `Diet: ${profile.nutrition.diet}, allergies: ${(profile.nutrition.allergies ?? []).join(', ') || 'none'}.` : '',
      meal ? `Targets: ${meal.targets.kcal} kcal, P${meal.targets.protein} C${meal.targets.carbs} F${meal.targets.fat}.` : '',
      workout ? `Workout plan: ${workout.name}. Days: ${workout.weeks[0].days.map((d) => `${d.title} (${d.exercises.map((e) => e.name).join(', ')})`).join(' | ')}` : '',
      recent.length ? `Recent sessions: ${recent.map((r) => `${r.title} ${new Date(r.date).toISOString().slice(0, 10)}`).join('; ')}.` : 'No sessions logged yet.',
    ].filter(Boolean).join('\n'),
  };
}

coachRouter.post(
  '/messages',
  aiLimiter,
  validate(coachMessageSchema),
  ah(async (req, res) => {
    const userId = uid(req);
    const userMsg = await CoachMessage.create({ userId, role: 'user', content: req.body.message });
    const ctx = await coachContext(userId);
    let reply: string | null = null;
    const ai = getAI();
    if (ai && (await takeAIQuota(userId))) {
      try {
        const history = (await CoachMessage.find({ userId }).sort({ createdAt: -1 }).limit(12).lean()).reverse();
        reply = await ai.chat({
          system: `You are FitForge Coach: upbeat, concise (under 160 words), evidence-based. Use the athlete context below. Never diagnose; for pain, injury, eating disorders, chest pain or medication questions, recommend a qualified professional. Use short paragraphs or bullets.\n\n${ctx.text}`,
          messages: history.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
        });
      } catch (err) {
        logger.warn({ err: (err as Error).message }, 'AI coach failed; using rules');
      }
    }
    let source = reply ? 'claude' : 'rules';
    if (!reply) {
      const question = String(req.body.message);
      const sensitive = /pain|hurt|injur|sharp|dizz|chest|faint|numb|medicat|disorder|pregnan|diagnos/i.test(question);
      const known = /protein|calorie|macro|sleep|sore|recover|plateau|alternative|motivat|fatigue|injury|today|hydration|water|streak|replace|swap|recovery|plateau|sleep|session|workout|challenge|recent|last week|yesterday/i.test(question);
      const topic = !sensitive && !known ? await detectTopic(question).catch(() => null) : null;
      if (topic) source = 'local';
      if (sensitive) {
        reply = 'I can help with your plan and logs. For medical or injury questions, please speak with a qualified healthcare professional.';
      } else if (topic === 'challenge' || /challenge/i.test(question)) {
        const challenge = await Challenge.findOne({ day: dayKey(), status: 'live' }).lean();
        const entry = challenge && await ChallengeEntry.findOne({ userId, challengeId: challenge._id }).lean();
        reply = challenge ? challenge.title + ' • ' + (entry?.progress ?? 0) + ' / ' + challenge.target + ' ' + challenge.unit + ' logged. Open Challenges to view the leaderboard.' : 'There is no live challenge right now.';
      } else if (topic === 'recent' || /recent|past session|last (workout|session|week)|yesterday|weekend/i.test(question)) {
        reply = ctx.recent.length ? 'Your latest sessions\n' + ctx.recent.map(r => '• ' + r.date.toISOString().slice(0,10) + ' — ' + r.title + ' (' + r.durationMin + ' min)').join('\n') : 'Log your first workout to see your training history.';
      } else {
        reply = ruleBasedReply(topic === 'workout' ? 'today' : topic || question, ctx);
      }
    }
    const assistant = await CoachMessage.create({ userId, role: 'assistant', content: reply, source });
    res.status(201).json({ user: userMsg.toObject(), assistant: assistant.toObject(), ai: source !== 'rules' });
  }),
);
