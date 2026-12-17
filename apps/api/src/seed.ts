/**
 * Demo data seeder: `npm run seed` (add `-- --reset` to wipe demo users first).
 * Creates a small, realistic community: athletes with plans, workout history, PRs, posts with generated
 * workout-card images, comments, likes, follows, clubs, buddy profiles, stories and today's challenge entries.
 *
 * All demo accounts use the password in DEMO_PASSWORD (default "Demo1234!") — TEST CREDENTIALS ONLY.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Types } from 'mongoose';
import { levelFromXp } from '@fitforge/shared';
import { connectDb, disconnectDb } from './config/db';
import { logger } from './config/logger';
import { hashPassword } from './modules/auth/service';
import { BuddyPrefs } from './modules/buddies/model';
import { ChallengeEntry } from './modules/challenges/model';
import { ensureTodayChallenge } from './modules/challenges/service';
import { Club, ClubMember } from './modules/clubs/model';
import { UserBadge, XPEvent } from './modules/gamification/model';
import { computeTargets } from './modules/onboarding/calc';
import { Profile } from './modules/onboarding/model';
import { generatePlans } from './modules/plans/service';
import { BodyMetric } from './modules/progress/model';
import { Comment, Follow, Like, Post, Story } from './modules/social/models';
import { User } from './modules/users/model';
import { PersonalRecord, WorkoutLog } from './modules/workouts/model';
import { UPLOAD_DIR } from './services/storage';

const PASSWORD = process.env.DEMO_PASSWORD ?? 'Demo1234!';
const DOMAIN = 'demo.fitforge.app';

const PEOPLE = [
  { name: 'Maya Chen', username: 'maya.lifts', goal: 'glute_focused', sex: 'female', age: 27, h: 165, w: 61, t: 60, bio: 'Hip thrust enjoyer 🍑 Coach in training. Doha ✈️ Berlin', city: 'Doha', interests: ['powerlifting', 'yoga'], schedule: ['morning'], diet: 'pescatarian' },
  { name: 'Omar Haddad', username: 'omar.strong', goal: 'strength_power', sex: 'male', age: 31, h: 182, w: 92, t: 95, bio: '200kg deadlift club. Chasing 250. Coffee then compounds.', city: 'Doha', interests: ['powerlifting', 'bodybuilding'], schedule: ['early_morning'], diet: 'halal' },
  { name: 'Priya Nair', username: 'priya.moves', goal: 'lean_toned', sex: 'female', age: 29, h: 160, w: 66, t: 58, bio: 'Down 9 kg with FitForge 🔥 Veggie, runner, sunrise person.', city: 'Bengaluru', interests: ['running', 'hiit'], schedule: ['early_morning', 'evening'], diet: 'veg' },
  { name: 'Leo Martins', username: 'leo_trains', goal: 'athletic_vtaper', sex: 'male', age: 24, h: 178, w: 76, t: 78, bio: 'V-taper in progress. Pull-ups > everything.', city: 'Lisbon', interests: ['calisthenics', 'swimming'], schedule: ['evening'], diet: 'non_veg' },
  { name: 'Aisha Rahman', username: 'aisha.fit', goal: 'slim_fit', sex: 'female', age: 34, h: 168, w: 74, t: 65, bio: 'Mum of 2. 30-min home workouts. Consistency is my superpower.', city: 'Doha', interests: ['hiit', 'yoga'], schedule: ['night'], diet: 'halal' },
  { name: 'Jonas Berg', username: 'jonas.pp', goal: 'muscular_bulk', sex: 'male', age: 26, h: 186, w: 80, t: 88, bio: 'Hardgainer turned 80 kg. Eating is training.', city: 'Oslo', interests: ['bodybuilding'], schedule: ['afternoon'], diet: 'non_veg' },
  { name: 'Sara Dimitri', username: 'saradeadlifts', goal: 'shredded_cut', sex: 'female', age: 30, h: 170, w: 63, t: 59, bio: 'Comp prep szn 🏆 Macros, mobility, mindset.', city: 'Athens', interests: ['bodybuilding', 'cycling'], schedule: ['morning'], diet: 'non_veg' },
  { name: 'Kai Tanaka', username: 'kai.bar', goal: 'calisthenics', sex: 'other', age: 22, h: 172, w: 68, t: 68, bio: 'Handstands, levers, park sessions. No gym, no problem.', city: 'Osaka', interests: ['calisthenics', 'boxing'], schedule: ['afternoon', 'evening'], diet: 'vegan' },
];

const HUES = [[200, 255, 61], [34, 211, 238], [139, 92, 246], [251, 191, 36], [248, 113, 113], [52, 211, 153]];

/** Generates a 1080x1350 workout-summary card as SVG (no external assets). */
function cardSvg(o: { title: string; sub: string; stats: [string, string][]; badge?: string; hue: number[]; handle: string }) {
  const [r, g, b] = o.hue;
  const stats = o.stats
    .map(([v, l], i) => `<g transform="translate(${80 + i * 320},820)"><rect width="290" height="200" rx="36" fill="rgba(255,255,255,.07)"/><text x="40" y="110" font-family="JetBrains Mono,monospace" font-size="78" font-weight="700" fill="#F2F4F7">${v}</text><text x="40" y="160" font-family="Inter,sans-serif" font-size="34" fill="#98A2B3">${l}</text></g>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
<defs><radialGradient id="a" cx="20%" cy="10%" r="80%"><stop offset="0" stop-color="rgb(${r},${g},${b})" stop-opacity=".55"/><stop offset=".6" stop-color="#07080A" stop-opacity="0"/></radialGradient>
<radialGradient id="b" cx="90%" cy="95%" r="60%"><stop offset="0" stop-color="#8B5CF6" stop-opacity=".45"/><stop offset="1" stop-color="#07080A" stop-opacity="0"/></radialGradient>
<pattern id="grid" width="72" height="72" patternUnits="userSpaceOnUse"><path d="M72 0H0V72" fill="none" stroke="rgba(255,255,255,.05)" stroke-width="2"/></pattern></defs>
<rect width="1080" height="1350" fill="#07080A"/><rect width="1080" height="1350" fill="url(#grid)"/><rect width="1080" height="1350" fill="url(#a)"/><rect width="1080" height="1350" fill="url(#b)"/>
<g transform="translate(80,90)"><rect width="84" height="84" rx="24" fill="#C8FF3D"/><path d="M47 14 24 47h16l-5 23 26-36H45l2-20Z" fill="#07080A"/><text x="110" y="58" font-family="Space Grotesk,Inter,sans-serif" font-size="44" font-weight="700" fill="#F2F4F7">Fit<tspan fill="#C8FF3D">Forge</tspan></text></g>
<text x="80" y="430" font-family="JetBrains Mono,monospace" font-size="32" letter-spacing="6" fill="#98A2B3">${o.sub.toUpperCase()}</text>
<text x="80" y="560" font-family="Space Grotesk,Inter,sans-serif" font-size="118" font-weight="700" fill="#F2F4F7">${o.title}</text>
${o.badge ? `<g transform="translate(80,620)"><rect width="${o.badge.length * 26 + 80}" height="96" rx="48" fill="rgb(${r},${g},${b})"/><text x="40" y="64" font-family="Inter,sans-serif" font-size="40" font-weight="800" fill="#07080A">${o.badge}</text></g>` : ''}
${stats}
<text x="80" y="1250" font-family="Inter,sans-serif" font-size="36" fill="#98A2B3">@${o.handle}</text></svg>`;
}

async function writeSvg(folder: string, svg: string): Promise<string> {
  const dir = path.join(UPLOAD_DIR, folder);
  await fs.mkdir(dir, { recursive: true });
  const name = `${crypto.randomBytes(12).toString('hex')}.svg`;
  await fs.writeFile(path.join(dir, name), svg);
  return `/uploads/${folder}/${name}`;
}

const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const daysAgo = (n: number, h = 8) => new Date(Date.now() - n * 86400_000 - h * 3600_000);

const POST_TEMPLATES = [
  { title: 'Leg Day', sub: 'Squat focus', badge: '🏆 NEW PR', caption: 'Squat PR today! Felt like flying 🚀 #legday #pr #fitforge' },
  { title: 'Push Day', sub: 'Chest · shoulders', caption: 'Bench felt smooth today. Tempo work pays off 💪 #pushday #bench' },
  { title: 'Pull Day', sub: 'Back & biceps', badge: '+12 reps', caption: 'Pull-ups getting easier every week. Who else is chasing 15 strict? #pullday #calisthenics' },
  { title: '5K Done', sub: 'Morning run', caption: 'Sunrise 5K before work ☀️ The daily challenge got me out the door #running #dailychallenge' },
  { title: 'Glute Lab', sub: 'Hip thrust day', badge: '🍑 140 kg', caption: 'Hip thrust 140 kg × 6!! Six months ago I was at 60. Trust the process #glutes #progress' },
  { title: 'Deload Week', sub: 'Recovery mode', caption: 'Deload week is not a weak week. Mobility, sleep and long walks 🧘 #recovery' },
  { title: 'Meal Prep', sub: 'Sunday ritual', caption: 'Sunday prep for the week: 2.2 kg chicken, 1 kg rice, a mountain of veg. #mealprep #macros' },
  { title: '30-Day Streak', sub: 'Consistency', badge: '🔥 30 days', caption: '30-day streak unlocked 🔥 Showing up beats motivation every time. #streak #consistency' },
];
const COMMENTS = ['Absolute beast 🔥', 'This is so motivating!', 'Form looks crisp 👌', 'Let’s goooo 🚀', 'Teach me your ways 🙏', 'PR city!', 'Inspired to hit the gym now', 'Consistency pays off 💪', 'Clean reps!', 'What program are you running?'];

async function main() {
  await connectDb();
  const reset = process.argv.includes('--reset');
  const existing = await User.find({ email: new RegExp(`@${DOMAIN.replace(/\./g, '\\.')}$`) }).select('_id').lean();
  if (existing.length && !reset) {
    logger.info(`Demo data already present (${existing.length} users). Run "npm run seed -- --reset" to recreate.`);
    await disconnectDb();
    return;
  }
  if (existing.length) {
    const ids = existing.map((u) => u._id);
    await Promise.all([
      User.deleteMany({ _id: { $in: ids } }), Profile.deleteMany({ userId: { $in: ids } }), WorkoutLog.deleteMany({ userId: { $in: ids } }),
      PersonalRecord.deleteMany({ userId: { $in: ids } }), Post.deleteMany({ authorId: { $in: ids } }), Comment.deleteMany({ authorId: { $in: ids } }),
      Like.deleteMany({ userId: { $in: ids } }), Follow.deleteMany({ $or: [{ followerId: { $in: ids } }, { followeeId: { $in: ids } }] }),
      Story.deleteMany({ authorId: { $in: ids } }), XPEvent.deleteMany({ userId: { $in: ids } }), UserBadge.deleteMany({ userId: { $in: ids } }),
      BodyMetric.deleteMany({ userId: { $in: ids } }), BuddyPrefs.deleteMany({ userId: { $in: ids } }), ChallengeEntry.deleteMany({ userId: { $in: ids } }),
      ClubMember.deleteMany({ userId: { $in: ids } }), Club.deleteMany({ ownerId: { $in: ids } }),
    ]);
    logger.info('Removed previous demo data');
  }

  const passwordHash = await hashPassword(PASSWORD);
  const users = [];
  for (const [i, p] of PEOPLE.entries()) {
    const xp = 600 + Math.floor(Math.random() * 5200);
    const streak = 2 + Math.floor(Math.random() * 40);
    const u = await User.create({
      email: `${p.username.replace(/[^a-z0-9]/g, '')}@${DOMAIN}`, passwordHash, emailVerified: true, name: p.name, username: p.username, usernameLower: p.username,
      bio: p.bio, xp, level: levelFromXp(xp).level, goalPhysique: p.goal, onboardingCompleted: true,
      streak: { current: streak, longest: streak + Math.floor(Math.random() * 20), lastActiveDay: new Date().toISOString().slice(0, 10) },
      createdAt: daysAgo(60 + i * 5),
    });
    const data = {
      goal: { goalPhysique: p.goal },
      body: { age: p.age, sex: p.sex, heightCm: p.h, weightKg: p.w, targetKg: p.t, bodyFat: null, somatotype: 'not_sure', units: 'metric' },
      training: { experience: i % 3 === 0 ? 'advanced' : 'intermediate', daysPerWeek: 3 + (i % 3), sessionMin: 60, equipment: p.goal === 'calisthenics' ? 'bodyweight' : 'gym', injuries: '', split: 'auto', timelineWeeks: 16 },
      nutrition: { diet: p.diet, allergies: [], cuisines: ['indian', 'middle_eastern', 'mediterranean'], mealsPerDay: 4, budget: 'medium', cookMin: 30 },
      lifestyle: { sleepH: 7.5, activity: 'moderate', stress: 'medium', waterL: 2.5 },
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const targets = computeTargets(data as any);
    await Profile.create({ userId: u._id, ...data, step: 5, completedAt: new Date(), targets, riskFlags: [] });
    await generatePlans(u._id);
    users.push({ doc: u, p });
  }
  logger.info(`Created ${users.length} demo athletes with plans`);

  // Workout history with progressive overload → PRs.
  for (const { doc, p } of users) {
    const lifts = p.goal === 'calisthenics' ? [['Pull-Up', 0], ['Push-Up', 0], ['Pistol Squat Progression', 0]] : [['Barbell Back Squat', p.w * 1.1], ['Barbell Bench Press', p.w * 0.8], ['Romanian Deadlift', p.w * 1.0], ['Barbell Hip Thrust', p.w * 1.3]];
    let workouts = 0;
    let volumeTotal = 0;
    for (let d = 21; d >= 1; d -= 2) {
      const progress = (21 - d) / 21;
      const exercises = lifts.slice(0, 3).map(([name, base]) => ({
        name: name as string,
        sets: Array.from({ length: 4 }, () => ({ reps: base ? 6 + Math.round(progress * 2) : 8 + Math.round(progress * 6), weightKg: base ? Math.round(((base as number) * (0.85 + progress * 0.2)) / 2.5) * 2.5 : 0, done: true, isPR: false })),
      }));
      const volume = exercises.reduce((s, e) => s + e.sets.reduce((a, x) => a + x.reps * x.weightKg, 0), 0);
      volumeTotal += volume;
      await WorkoutLog.create({ userId: doc._id, date: daysAgo(d, 18), title: pick(['Upper Power', 'Lower Strength', 'Full Body A', 'Push', 'Pull', 'Legs']), exercises, durationMin: 50 + Math.floor(Math.random() * 25), volumeKg: volume, totalSets: 12 });
      workouts++;
    }
    for (const [name, base] of lifts.slice(0, 3)) {
      const w = base ? Math.round(((base as number) * 1.05) / 2.5) * 2.5 : 0;
      const reps = base ? 8 : 14;
      await PersonalRecord.create({ userId: doc._id, exercise: name, e1rm: w ? Math.round(w * (1 + reps / 30)) : reps, weightKg: w, reps, achievedAt: daysAgo(1) });
    }
    for (let k = 0; k < 6; k++) await BodyMetric.create({ userId: doc._id, date: daysAgo(35 - k * 6), weightKg: Math.round((p.w + (p.t - p.w) * (k / 10) + (Math.random() - 0.5)) * 10) / 10, waist: 80 - k * 0.4 });
    await User.updateOne({ _id: doc._id }, { 'stats.workouts': workouts, 'stats.prs': 3, 'stats.challengesCompleted': 3 + Math.floor(Math.random() * 15) });
    for (const key of ['first_rep', 'ten_down', 'first_pr', 'streak_3', 'challenger', 'first_post']) await UserBadge.create({ userId: doc._id, key }).catch(() => undefined);
    for (let d = 0; d < 7; d++) await XPEvent.create({ userId: doc._id, source: 'seed', refId: `seed-${d}`, amount: 40 + Math.floor(Math.random() * 120), createdAt: daysAgo(d) });
    logger.debug({ user: doc.username, volumeTotal }, 'history seeded');
  }

  // Follows: everyone follows ~5 others.
  for (const a of users)
    for (const b of users)
      if (a !== b && Math.random() < 0.65) await Follow.create({ followerId: a.doc._id, followeeId: b.doc._id, status: 'active' }).catch(() => undefined);
  for (const { doc } of users) {
    await User.updateOne({ _id: doc._id }, { 'stats.followers': await Follow.countDocuments({ followeeId: doc._id }), 'stats.following': await Follow.countDocuments({ followerId: doc._id }) });
  }

  // Posts with generated cards, likes and comments.
  let postCount = 0;
  for (const [i, { doc }] of users.entries()) {
    const n = 2 + (i % 3);
    for (let k = 0; k < n; k++) {
      const t = POST_TEMPLATES[(i * 3 + k) % POST_TEMPLATES.length];
      const url = await writeSvg('posts', cardSvg({ title: t.title, sub: t.sub, badge: t.badge, hue: HUES[(i + k) % HUES.length], handle: doc.username, stats: [[`${45 + k * 7}`, 'minutes'], [`${(8 + i + k) * 1000}`.replace(/(\d)(?=(\d{3})+$)/g, '$1,'), 'kg volume'], [`${14 + k}`, 'sets']] }));
      const createdAt = daysAgo(k * 2 + (i % 4), 3 + k);
      const post = await Post.create({ authorId: doc._id, media: [{ url, type: 'image', w: 1080, h: 1350 }], caption: t.caption, hashtags: (t.caption.match(/#(\w+)/g) ?? []).map((h) => h.slice(1).toLowerCase()), createdAt });
      postCount++;
      const likers = users.filter((u) => u.doc._id !== doc._id && Math.random() < 0.6);
      for (const l of likers) await Like.create({ userId: l.doc._id, targetId: post._id, targetType: 'post' });
      const commenters = users.filter((u) => u.doc._id !== doc._id && Math.random() < 0.35);
      for (const c of commenters) await Comment.create({ postId: post._id, authorId: c.doc._id, body: pick(COMMENTS), createdAt: new Date(createdAt.getTime() + 3600_000) });
      await Post.updateOne({ _id: post._id }, { likeCount: likers.length, commentCount: commenters.length });
    }
    await User.updateOne({ _id: doc._id }, { 'stats.posts': n });
  }
  logger.info(`Created ${postCount} posts`);

  // Stories (24h).
  for (const { doc } of users.slice(0, 5)) {
    const url = await writeSvg('stories', cardSvg({ title: pick(['Gym time', 'Day 1 vs now', 'Rest day', 'PR attempt']), sub: 'Story', hue: pick(HUES), handle: doc.username, stats: [] }));
    await Story.create({ authorId: doc._id, media: { url, type: 'image', w: 1080, h: 1350 }, caption: pick(['Who’s training tonight?', 'Coffee + compounds ☕', 'Let’s get it 💪', '']), expiresAt: new Date(Date.now() + 20 * 3600_000) });
  }

  // Clubs.
  const clubs = [
    { name: '5AM Club', emoji: '🌅', description: 'Early birds who train before the world wakes up. Weekly XP race every Monday.', tags: ['morning', 'discipline'] },
    { name: 'Powerlifters', emoji: '🏋️', description: 'Squat, bench, deadlift. Share your top sets and form checks.', tags: ['powerlifting', 'strength'] },
    { name: 'Glute Lab', emoji: '🍑', description: 'Hip thrusts, RDLs and progress pics. All levels welcome.', tags: ['glutes', 'women'] },
    { name: 'Run Crew', emoji: '🏃', description: 'From couch-to-5K to marathon. Log your runs, cheer each other on.', tags: ['running', 'cardio'] },
  ];
  for (const [i, c] of clubs.entries()) {
    const owner = users[i * 2 % users.length].doc;
    const club = await Club.create({ ...c, slug: c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), ownerId: owner._id, memberCount: 0 });
    const members = users.filter((u, k) => u.doc._id === owner._id || (k + i) % 2 === 0);
    for (const m of members) await ClubMember.create({ clubId: club._id, userId: m.doc._id, role: m.doc._id === owner._id ? 'owner' : 'member' }).catch(() => undefined);
    await Club.updateOne({ _id: club._id }, { memberCount: await ClubMember.countDocuments({ clubId: club._id }) });
  }

  // Buddy profiles.
  for (const { doc, p } of users)
    await BuddyPrefs.create({ userId: doc._id, visible: true, city: p.city, cityLower: p.city.toLowerCase(), schedule: p.schedule, interests: p.interests, bio: p.bio.slice(0, 120), goalPhysique: p.goal });

  // Today's challenge with live entries.
  const today = await ensureTodayChallenge();
  if (today) {
    let participants = 0;
    let completions = 0;
    for (const { doc } of users) {
      const ratio = Math.random();
      const raw = today.target * Math.min(1.1, 0.25 + ratio);
      const progress = ['water', 'distance'].includes(today.type) ? Math.round(raw * 10) / 10 : Math.round(raw);
      const completed = progress >= today.target;
      await ChallengeEntry.create({ challengeId: today._id, userId: doc._id, day: today.day, progress, completedAt: completed ? daysAgo(0, Math.random() * 4) : undefined });
      participants++;
      if (completed) completions++;
    }
    await today.updateOne({ $inc: { participants, completions } });
  }

  logger.info(`Seed complete ✔  Log in as any demo athlete, e.g. maya.lifts → email "mayalifts@${DOMAIN}" (password in DEMO_PASSWORD / README).`);
  await disconnectDb();
}

main().catch(async (err) => {
  logger.error({ err }, 'Seed failed');
  await disconnectDb().catch(() => undefined);
  process.exit(1);
});
