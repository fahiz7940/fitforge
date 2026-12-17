import cron from 'node-cron';
import { logger } from '../config/logger';
import { ensureTodayChallenge } from '../modules/challenges/service';
import { sendWeeklyRecaps } from '../modules/gamification/recap';

/** Background schedules. All times are UTC. */
export function startJobs(): void {
  // Publish the daily challenge right after midnight UTC (and ensure one exists at boot).
  cron.schedule('0 0 * * *', () => {
    ensureTodayChallenge().catch((err) => logger.error({ err }, 'daily challenge job failed'));
  }, { timezone: 'UTC' });

  // Weekly recap every Monday 08:00 UTC.
  cron.schedule('0 8 * * 1', () => {
    sendWeeklyRecaps().catch((err) => logger.error({ err }, 'weekly recap job failed'));
  }, { timezone: 'UTC' });

  ensureTodayChallenge().catch((err) => logger.error({ err }, 'boot challenge ensure failed'));
  logger.debug('Jobs scheduled');
}
