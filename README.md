# FitForge

**Train. Track. Together.** FitForge is a MERN fitness platform. It gives you AI-personalised workout and meal plans, a daily community challenge with a live leaderboard, an Instagram-style social feed, and gamification (XP, streaks and badges) to keep you coming back.

- **Frontend:** React 18, TypeScript, Vite, Tailwind, Framer Motion, TanStack Query, Zustand, React Hook Form + Zod, Recharts, PWA
- **Backend:** Node, Express, TypeScript, Mongoose, Zod, Socket.IO, node-cron, argon2id, JWT with rotating refresh cookies
- **AI:** a provider-agnostic layer that uses Claude by default and falls back to a deterministic rules engine when no key is set. Calories and macros are always computed on the server with Mifflin-St Jeor.

```
apps/api        Express API (feature modules under src/modules/*)
apps/web        React SPA (features under src/features/*)
packages/shared Zod schemas, enums and level maths shared by both apps
```

## Classroom demo

The homepage reads aggregate counts from /api/v1/community/stats. Sample athlete stories and pricing previews are illustrative. Sample photographs and credits are in apps/web/public/demo. Local demo records and uploads are in .data and do not travel with a Git checkout.

Without an Anthropic key, plans use the built-in generator. Coach answers direct questions using plan data and rules. For additional phrasing it can use [Qwen2.5 0.5B Instruct](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct) locally to select a topic. The app builds the reply from that topic and saved records, so the model does not invent plan numbers. Test with “How much should I drink?” or “Show my recent sessions”. The first model lookup may take a few seconds.

The local model is cached outside version control. On another machine, run `node apps/api/install-coach.mjs` from the repository root before launching the API (about 800 MB). The installer verifies file hashes. Without the cache, the coach still supports direct questions. A configured Claude API takes precedence and can receive athlete context and chat history.

## Quick start (local)

Requires Node 20+.

```bash
npm install
cp apps/api/.env.example apps/api/.env      # then set the JWT secrets
npm run dev                                 # API :4000 + web :5173
```

Open http://localhost:5173.

### Database

Leave `MONGODB_URI` empty in development. The API then starts an **embedded MongoDB** whose data lives in `.data/mongo`. The `mongod` binary is taken from `.cache/mongodb/bin/mongod(.exe)` if present; otherwise `mongodb-memory-server` downloads it into `.cache/mongodb-binaries`.

For production, or if you'd rather use Atlas in development, set `MONGODB_URI` to your Atlas connection string.

### Demo data

```bash
npm run seed                # add `-- --reset` to recreate
```

This creates 8 demo athletes, along with their plans, workout history, PRs, posts, comments, follows, clubs, stories, buddy profiles and today's challenge entries.

- **Login:** `mayalifts@demo.fitforge.app` (every demo account is `<username without dots/underscores>@demo.fitforge.app`).
- **Password:** the value of `DEMO_PASSWORD`, which defaults to `Demo1234!`. This is a test credential for local use only.
- **Admin:** `omarstrong@demo.fitforge.app` is listed in `ADMIN_EMAILS` in the dev `.env`, so it becomes an admin on login. The admin panel is at `/app/admin`.

### Optional integrations

| Env | Effect when set | Fallback |
|---|---|---|
| `ANTHROPIC_API_KEY` | Claude designs plans (validated with Zod, retried, cached) and powers the coach chat | Rules engine plus offline coach |
| `GOOGLE_CLIENT_ID/SECRET` | "Continue with Google" | Button hidden |
| `CLOUDINARY_URL` | Media stored on Cloudinary | Local disk `.data/uploads` |
| `SMTP_URL` | Real verification, reset and recap emails | Emails logged to the API console. Dev responses also include the link |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API (tsx watch) and web (Vite) together |
| `npm test` | API: Vitest + Supertest (auth, onboarding→plans→logging, social, calorie engine, generators). Web: unit tests |
| `npm run typecheck` | `tsc` for both apps |
| `npm run build` | Bundles the API (tsup) and builds the web app with its PWA service worker |
| `npm run seed` | Demo data |

## Security

- Helmet (CSP in production), a CORS allowlist and per-route rate limits for auth, AI and writes.
- NoSQL operator stripping on every request, and Zod validation on every input. Text is HTML-stripped and React escapes everything it renders.
- Passwords use argon2id, with account lockout after repeated failures and no account enumeration.
- Access tokens last 15 minutes and are kept in memory. Refresh tokens are httpOnly, path-scoped cookies that rotate on each use, with reuse detection that revokes the whole token family.
- Uploads are type-checked from their magic bytes (not the client's MIME type) and size-limited: 10 MB for images, 50 MB for video. Media URLs must come from our own storage.
- Role-based admin, centralised error handling with no stack traces in production, and structured pino logs with secrets redacted.
- GDPR: JSON data export, plus permanent account deletion after a password or username re-check.

## Deployment

1. **Database:** create a MongoDB Atlas cluster and copy its connection string.
2. **API** (Render, Railway, Fly). It needs a long-running process for Socket.IO and the cron jobs, so don't use serverless.
   - Build: `npm ci && npm run build -w @fitforge/api`
   - Start: `node apps/api/dist/server.js`
   - Env: `NODE_ENV=production`, `MONGODB_URI`, `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` (48+ random bytes each), `WEB_ORIGIN=https://your-web-domain`, `API_PUBLIC_URL=https://your-api-domain`, plus any optional integrations. Use Cloudinary in production, because local disk on most hosts is ephemeral.
3. **Web** (Vercel or Netlify):
   - Root `apps/web`, build `npm run build`, output `dist`.
   - Set `VITE_API_URL=https://your-api-domain/api/v1` and `VITE_SOCKET_URL=https://your-api-domain`.
   - Add an SPA rewrite so that `/*` serves `/index.html`.
   - The refresh cookie is `SameSite=None; Secure` in production, so serve both apps over HTTPS.
4. **Single-service option:** build both apps, then run the API with `NODE_ENV=production`. It serves `apps/web/dist` itself, with a SPA fallback.
5. **Docker:** `docker compose up --build` starts MongoDB, the API and the web app.

## Known limitations

- Streaks and daily challenges roll over at UTC midnight, not the user's local midnight. The nutrition log uses the user's local day.
- Direct messages aren't implemented yet; they were the stretch goal.
- Progress photos are stored under unguessable URLs but aren't access-controlled. Signed URLs are recommended for production.
- The weekly recap email uses console or SMTP delivery. Wire in a provider such as Resend or SES for scale.
