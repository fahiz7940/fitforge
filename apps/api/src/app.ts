import { ah } from './utils/async';
import { dayKey } from './utils/dates';
import { Challenge } from './modules/challenges/model';
import { WorkoutLog } from './modules/workouts/model';
import { Club } from './modules/clubs/model';
import { User } from './modules/users/model';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env';
import { logger } from './config/logger';
import { errorHandler, notFoundHandler } from './middleware/error';
import { globalLimiter } from './middleware/rateLimit';
import { sanitize } from './middleware/sanitize';
import { adminRouter } from './modules/admin/routes';
import { authRouter } from './modules/auth/routes';
import { buddiesRouter } from './modules/buddies/routes';
import { challengesRouter } from './modules/challenges/routes';
import { clubsRouter } from './modules/clubs/routes';
import { coachRouter } from './modules/coach/routes';
import { gamificationRouter } from './modules/gamification/routes';
import { notificationsRouter } from './modules/notifications/routes';
import { nutritionRouter } from './modules/nutrition/routes';
import { onboardingRouter } from './modules/onboarding/routes';
import { plansRouter } from './modules/plans/routes';
import { progressRouter } from './modules/progress/routes';
import { exploreRouter, reportsRouter } from './modules/social/explore.routes';
import { commentsRouter, postsRouter } from './modules/social/posts.routes';
import { storiesRouter } from './modules/social/stories.routes';
import { uploadsRouter } from './modules/social/uploads.routes';
import { privacyRouter } from './modules/users/privacy.routes';
import { usersRouter } from './modules/users/routes';
import { workoutsRouter } from './modules/workouts/routes';
import { UPLOAD_DIR } from './services/storage';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }, // let the web origin render /uploads media
      contentSecurityPolicy: env.isProd
        ? {
            directives: {
              defaultSrc: ["'self'"],
              imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com', 'https://lh3.googleusercontent.com'],
              mediaSrc: ["'self'", 'blob:', 'https://res.cloudinary.com'],
              connectSrc: ["'self'", 'wss:', 'ws:'],
              styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
              fontSrc: ["'self'", 'https://fonts.gstatic.com'],
              scriptSrc: ["'self'"],
            },
          }
        : false,
    }),
  );
  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || env.webOrigins.includes(origin)) return cb(null, true);
        cb(null, false);
      },
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());
  if (!env.isTest) app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/api/v1/health' } }));
  app.use(sanitize);

  // User media (local storage mode). nosniff + no inline execution.
  app.use(
    '/uploads',
    express.static(UPLOAD_DIR, {
      maxAge: '7d',
      immutable: true,
      fallthrough: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; img-src data:");
      },
    }),
  );

  const api = express.Router();
  api.use(globalLimiter);
  api.get('/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
  api.get('/community/stats', ah(async (_req, res) => {
    const [athletes, workouts, clubs, challenge] = await Promise.all([
      User.countDocuments({ onboardingCompleted: true }), WorkoutLog.countDocuments(),
      Club.countDocuments(), Challenge.findOne({ day: dayKey(), status: 'live' })
        .select('title emoji participants completions -_id').lean(),
    ]);
    res.set('Cache-Control', 'public, max-age=20').json({ athletes, workouts, clubs, challenge });
  }));
  api.use('/auth', authRouter);
  api.use('/users', usersRouter);
  api.use('/privacy', privacyRouter);
  api.use('/onboarding', onboardingRouter);
  api.use('/plans', plansRouter);
  api.use('/workouts', workoutsRouter);
  api.use('/progress', progressRouter);
  api.use('/nutrition', nutritionRouter);
  api.use('/gamification', gamificationRouter);
  api.use('/challenges', challengesRouter);
  api.use('/posts', postsRouter);
  api.use('/comments', commentsRouter);
  api.use('/stories', storiesRouter);
  api.use('/explore', exploreRouter);
  api.use('/reports', reportsRouter);
  api.use('/uploads', uploadsRouter);
  api.use('/notifications', notificationsRouter);
  api.use('/clubs', clubsRouter);
  api.use('/buddies', buddiesRouter);
  api.use('/coach', coachRouter);
  api.use('/admin', adminRouter);
  api.use(notFoundHandler);
  app.use('/api/v1', api);

  // Optional single-service deploy: serve the built web app with SPA fallback.
  const webDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist');
  if (env.isProd && fs.existsSync(webDist)) {
    app.use(express.static(webDist, { maxAge: '1h', index: false }));
    app.get('*', (_req, res) => res.sendFile(path.join(webDist, 'index.html')));
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
