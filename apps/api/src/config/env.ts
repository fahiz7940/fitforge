import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../../..');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),
  WEB_ORIGIN: z.string().default('http://localhost:5173'),
  API_PUBLIC_URL: z.string().default('http://localhost:4000'),
  MONGODB_URI: z.string().optional().default(''),
  DATA_DIR: z.string().default(path.join(repoRoot, '.data')),
  JWT_ACCESS_SECRET: z.string().default('dev-access-secret-change-me-dev-access-secret'),
  JWT_REFRESH_SECRET: z.string().default('dev-refresh-secret-change-me-dev-refresh-secret'),
  ADMIN_EMAILS: z.string().default(''),
  GOOGLE_CLIENT_ID: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().default(''),
  ANTHROPIC_API_KEY: z.string().default(''),
  AI_MODEL_PLAN: z.string().default('claude-sonnet-5-5'),
  AI_MODEL_FAST: z.string().default('claude-haiku-5-5'),
  AI_DAILY_LIMIT: z.coerce.number().default(30),
  CLOUDINARY_URL: z.string().default(''),
  SMTP_URL: z.string().default(''),
  MAIL_FROM: z.string().default('FitForge <no-reply@fitforge.app>'),
});

// Hosts like Render inject PORT in production. In development PORT may belong to the web dev server,
// so the API uses API_PORT (default 4000) to avoid colliding with Vite.
const rawEnv = { ...process.env };
if (rawEnv.NODE_ENV !== 'production') rawEnv.PORT = rawEnv.API_PORT ?? '4000';
const parsed = schema.safeParse(rawEnv);
if (!parsed.success) {
  console.error('Invalid environment configuration', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  webOrigins: parsed.data.WEB_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean),
  adminEmails: parsed.data.ADMIN_EMAILS.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
  googleEnabled: Boolean(parsed.data.GOOGLE_CLIENT_ID && parsed.data.GOOGLE_CLIENT_SECRET),
  aiEnabled: Boolean(parsed.data.ANTHROPIC_API_KEY),
};

if (env.isProd) {
  // Refuse to boot production with dev secrets or without a real database.
  if (env.JWT_ACCESS_SECRET.startsWith('dev-') || env.JWT_REFRESH_SECRET.startsWith('dev-') ||
      env.JWT_ACCESS_SECRET.length < 32 || env.JWT_REFRESH_SECRET.length < 32) {
    console.error('JWT secrets must be set to strong (32+ char) values in production.');
    process.exit(1);
  }
  if (!env.MONGODB_URI) {
    console.error('MONGODB_URI is required in production.');
    process.exit(1);
  }
}
