import { Router } from 'express';
import { Types } from 'mongoose';
import { XP_RULES, workoutLogSchema, type WorkoutLogInput } from '@fitforge/shared';
import { requireAuth, uid } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { ah, oid } from '../../utils/async';
import { notFound } from '../../utils/AppError';
import { cursorFilter, page, parseLimit } from '../../utils/cursor';
import { cleanText } from '../../utils/text';
import { recordActivity } from '../gamification/service';
import { notify } from '../notifications/service';
import { User } from '../users/model';
import { PersonalRecord, WorkoutLog } from './model';

export const workoutsRouter = Router();
workoutsRouter.use(requireAuth);

/** Epley estimated 1RM; for bodyweight sets (0 kg) the score is simply reps. */
export const e1rm = (w: number, r: number) => (w > 0 ? Math.round(w * (1 + Math.min(r, 12) / 30) * 10) / 10 : r);

interface PRHit {
  exercise: string;
  weightKg: number;
  reps: number;
  e1rm: number;
  previous: number | null;
}

async function detectPRs(userId: Types.ObjectId, input: WorkoutLogInput, logId: Types.ObjectId) {
  const prs: PRHit[] = [];
  const exercises = input.exercises.map((ex) => ({ ...ex, sets: ex.sets.map((s) => ({ ...s, isPR: false })) }));
  const names = exercises.map((e) => e.name);
  const existing = await PersonalRecord.find({ userId, exercise: { $in: names } }).lean();
  const map = new Map(existing.map((p) => [p.exercise, p]));
  for (const ex of exercises) {
    let bestIdx = -1;
    let best = 0;
    ex.sets.forEach((s, i) => {
      if (!s.done || s.reps <= 0) return;
      const score = e1rm(s.weightKg, s.reps);
      if (score > best) {
        best = score;
        bestIdx = i;
      }
    });
    if (bestIdx < 0) continue;
    const prev = map.get(ex.name);
    if (!prev || best > (prev.e1rm ?? 0)) {
      const s = ex.sets[bestIdx];
      s.isPR = Boolean(prev); // first-ever log of an exercise is a baseline, not a celebration
      await PersonalRecord.updateOne(
        { userId, exercise: ex.name },
        { e1rm: best, weightKg: s.weightKg, reps: s.reps, logId, achievedAt: new Date() },
        { upsert: true },
      );
      if (prev) prs.push({ exercise: ex.name, weightKg: s.weightKg, reps: s.reps, e1rm: best, previous: prev.e1rm ?? null });
    }
  }
  return { prs, exercises };
}

workoutsRouter.post(
  '/',
  validate(workoutLogSchema),
  ah(async (req, res) => {
    const userId = uid(req);
    const input = req.body as WorkoutLogInput;
    const logId = new Types.ObjectId();
    const { prs, exercises } = await detectPRs(userId, input, logId);
    let volume = 0;
    let totalSets = 0;
    for (const ex of exercises)
      for (const s of ex.sets)
        if (s.done) {
          totalSets++;
          volume += s.reps * s.weightKg;
        }
    const log = await WorkoutLog.create({
      _id: logId,
      userId,
      planId: input.planId && Types.ObjectId.isValid(input.planId) ? input.planId : undefined,
      date: input.date ?? new Date(),
      title: cleanText(input.title),
      exercises,
      durationMin: input.durationMin,
      volumeKg: Math.round(volume),
      totalSets,
      prCount: prs.length,
      notes: cleanText(input.notes ?? ''),
    });
    await User.updateOne({ _id: userId }, { $inc: { 'stats.workouts': 1, 'stats.prs': prs.length } });
    const xp = await recordActivity(userId, 'workout', String(log._id), XP_RULES.workout + prs.length * XP_RULES.pr);
    for (const pr of prs) await notify(userId, { type: 'pr', text: `🏆 New PR on ${pr.exercise}: ${pr.weightKg > 0 ? `${pr.weightKg} kg × ${pr.reps}` : `${pr.reps} reps`}` });
    res.status(201).json({ log: log.toObject(), prs, xp });
  }),
);

workoutsRouter.get(
  '/',
  ah(async (req, res) => {
    const limit = parseLimit(req.query.limit, 20);
    const docs = await WorkoutLog.find({ userId: uid(req), ...cursorFilter(req.query.cursor, 'date') })
      .sort({ date: -1, _id: -1 })
      .limit(limit + 1)
      .lean();
    res.json(page(docs, limit, 'date'));
  }),
);

/** Aggregates for charts: weekly volume + sessions, and a calendar of active days. */
workoutsRouter.get(
  '/stats',
  ah(async (req, res) => {
    const days = Math.min(365, Math.max(7, Number(req.query.days) || 84));
    const since = new Date(Date.now() - days * 86400_000);
    const logs = await WorkoutLog.find({ userId: uid(req), date: { $gte: since } }).select('date volumeKg durationMin totalSets').sort({ date: 1 }).lean();
    const weeks = new Map<string, { week: string; volume: number; sessions: number; minutes: number }>();
    for (const l of logs) {
      const d = new Date(l.date);
      const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7)));
      const k = monday.toISOString().slice(0, 10);
      const w = weeks.get(k) ?? { week: k, volume: 0, sessions: 0, minutes: 0 };
      w.volume += l.volumeKg ?? 0;
      w.sessions += 1;
      w.minutes += l.durationMin ?? 0;
      weeks.set(k, w);
    }
    res.json({
      weekly: [...weeks.values()],
      activeDays: [...new Set(logs.map((l) => new Date(l.date).toISOString().slice(0, 10)))],
      totals: {
        sessions: logs.length,
        volume: logs.reduce((s, l) => s + (l.volumeKg ?? 0), 0),
        minutes: logs.reduce((s, l) => s + (l.durationMin ?? 0), 0),
      },
    });
  }),
);

workoutsRouter.get(
  '/prs',
  ah(async (req, res) => {
    const items = await PersonalRecord.find({ userId: uid(req) }).sort({ achievedAt: -1 }).limit(100).lean();
    res.json({ items });
  }),
);

/** Best estimated 1RM per session for one exercise (strength chart). */
workoutsRouter.get(
  '/exercise-history',
  ah(async (req, res) => {
    const name = String(req.query.name ?? '').slice(0, 80);
    const logs = await WorkoutLog.find({ userId: uid(req), 'exercises.name': name }).select('date exercises').sort({ date: 1 }).limit(100).lean();
    const series = logs.map((l) => {
      const ex = l.exercises.find((e) => e.name === name);
      const best = Math.max(0, ...(ex?.sets ?? []).filter((s) => s.done !== false).map((s) => e1rm(s.weightKg ?? 0, s.reps ?? 0)));
      return { date: l.date, e1rm: best };
    });
    res.json({ name, series });
  }),
);

/** Distinct exercise names the user has logged (for quick-add). */
workoutsRouter.get(
  '/exercise-names',
  ah(async (req, res) => {
    const names = await WorkoutLog.distinct('exercises.name', { userId: uid(req) });
    res.json({ items: names.slice(0, 200) });
  }),
);

workoutsRouter.get(
  '/:id',
  ah(async (req, res) => {
    const log = await WorkoutLog.findOne({ _id: oid(req.params.id), userId: uid(req) }).lean();
    if (!log) throw notFound('Workout');
    res.json(log);
  }),
);

workoutsRouter.delete(
  '/:id',
  ah(async (req, res) => {
    const log = await WorkoutLog.findOneAndDelete({ _id: oid(req.params.id), userId: uid(req) }).lean();
    if (!log) throw notFound('Workout');
    await User.updateOne({ _id: uid(req), 'stats.workouts': { $gt: 0 } }, { $inc: { 'stats.workouts': -1 } });
    res.status(204).end();
  }),
);
