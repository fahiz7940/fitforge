import type { Types } from 'mongoose';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { emailLayout, sendMail } from '../../services/mailer';
import { dayKey } from '../../utils/dates';
import { notify } from '../notifications/service';
import { User } from '../users/model';
import { WorkoutLog } from '../workouts/model';
import { XPEvent } from './model';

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

export async function buildRecap(userId: Types.ObjectId): Promise<Recap> {
  const to = new Date();
  const from = new Date(to.getTime() - 7 * 86400_000);
  const [logs, prs, xp, user] = await Promise.all([
    WorkoutLog.find({ userId, date: { $gte: from } }).select('durationMin volumeKg').lean(),
    WorkoutLog.aggregate<{ count: number }>([{ $match: { userId, date: { $gte: from } } }, { $group: { _id: null, count: { $sum: '$prCount' } } }]).then(rows => rows[0]?.count ?? 0),
    XPEvent.aggregate<{ total: number }>([{ $match: { userId, createdAt: { $gte: from } } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    User.findById(userId).select('streak name').lean(),
  ]);
  const workouts = logs.length;
  const minutes = logs.reduce((s, l) => s + (l.durationMin ?? 0), 0);
  const volumeKg = Math.round(logs.reduce((s, l) => s + (l.volumeKg ?? 0), 0));
  const headline =
    workouts === 0
      ? 'A fresh week is the perfect restart. One session gets the streak going again.'
      : prs > 0
        ? `${prs} new PR${prs > 1 ? 's' : ''} this week. You're getting stronger.`
        : workouts >= 4
          ? 'Elite consistency. Keep the engine running.'
          : 'Solid week. Add one more session next week to level up faster.';
  return { from: dayKey(from), to: dayKey(to), workouts, minutes, volumeKg, prs, xp: xp[0]?.total ?? 0, streak: user?.streak?.current ?? 0, headline };
}

/** Monday job: in-app notification + email for opted-in users active in the last 60 days. */
export async function sendWeeklyRecaps(): Promise<void> {
  const since = new Date(Date.now() - 60 * 86400_000);
  const cursor = User.find({ 'settings.weeklyRecap': true, lastSeenAt: { $gte: since } }).select('_id email name').lean().cursor();
  let sent = 0;
  for await (const u of cursor) {
    const r = await buildRecap(u._id);
    const line = `${r.workouts} workouts · ${r.minutes} min · ${r.volumeKg.toLocaleString()} kg lifted · +${r.xp} XP`;
    await notify(u._id, { type: 'recap', text: `Your week: ${line}. ${r.headline}` });
    await sendMail(
      u.email,
      'Your FitForge weekly recap',
      `Hi ${u.name},\n\n${line}\n${r.headline}\n\nOpen FitForge: ${env.webOrigins[0]}/app`,
      emailLayout('Your week in review', `${line}<br/><br/>${r.headline}`, { label: 'Open FitForge', url: `${env.webOrigins[0]}/app` }),
    );
    sent++;
  }
  logger.info({ sent }, 'Weekly recaps sent');
}
