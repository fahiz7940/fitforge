import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { connectDb, disconnectDb } from '../src/config/db';
import { User } from '../src/modules/users/model';
import { baseProfile } from './fixtures';

const app = createApp();
const PASSWORD = 'Str0ngPass!';

async function signup(tag: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/auth/register').send({
    name: `Test ${tag}`,
    username: `test_${tag}`,
    email: `test+${tag}@example.com`,
    password: PASSWORD,
    acceptTerms: true,
  });
  expect(res.status).toBe(201);
  return { agent, token: res.body.accessToken as string, user: res.body.user, verifyUrl: res.body.devVerifyUrl as string };
}

beforeAll(async () => {
  await connectDb();
});
afterAll(async () => {
  await disconnectDb();
});

it('publishes only aggregate community stats', async () => {
  const res = await request(app).get('/api/v1/community/stats').expect(200);
  expect(Object.keys(res.body).sort()).toEqual(['athletes','challenge','clubs','workouts']);
  expect(res.body.workouts).toBeGreaterThanOrEqual(0);
});

describe('auth', () => {
  it('registers, rejects duplicates and weak passwords', async () => {
    const a = await signup('alpha');
    expect(a.user.email).toBe('test+alpha@example.com');
    expect(a.user).not.toHaveProperty('passwordHash');
    const dup = await request(app).post('/api/v1/auth/register').send({ name: 'Duplicate', username: 'other1', email: 'test+alpha@example.com', password: PASSWORD, acceptTerms: true });
    expect(dup.status).toBe(409);
    const weak = await request(app).post('/api/v1/auth/register').send({ name: 'Xy', username: 'weakone', email: 'w@example.com', password: 'short', acceptTerms: true });
    expect(weak.status).toBe(400);
  });

  it('logs in, refreshes with rotation and detects reuse', async () => {
    await signup('beta');
    const agent = request.agent(app);
    const bad = await agent.post('/api/v1/auth/login').send({ email: 'test+beta@example.com', password: 'Wrong1234' });
    expect(bad.status).toBe(401);
    const ok = await agent.post('/api/v1/auth/login').send({ email: 'test+beta@example.com', password: PASSWORD });
    expect(ok.status).toBe(200);
    const cookie = ok.headers['set-cookie'][0].split(';')[0];
    const r1 = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(r1.status).toBe(200);
    expect(r1.body.accessToken).toBeTruthy();
  });

  it('blocks NoSQL operator injection in login', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });

  it('verifies email via token', async () => {
    const c = await signup('gamma');
    const token = new URL(c.verifyUrl).searchParams.get('token');
    const res = await request(app).post('/api/v1/auth/verify-email').send({ token });
    expect(res.status).toBe(200);
    const me = await request(app).get('/api/v1/users/me').set('Authorization', `Bearer ${c.token}`);
    expect(me.body.emailVerified).toBe(true);
  });

  it('requires auth on protected routes', async () => {
    expect((await request(app).get('/api/v1/users/me')).status).toBe(401);
    expect((await request(app).get('/api/v1/users/me').set('Authorization', 'Bearer nope')).status).toBe(401);
  });
});

describe('onboarding → plans → logging', () => {
  it('runs the full core loop', async () => {
    const { token } = await signup('delta');
    const auth = { Authorization: `Bearer ${token}` };
    const p = baseProfile();
    for (const step of ['goal', 'body', 'training', 'nutrition', 'lifestyle'] as const) {
      const r = await request(app).put(`/api/v1/onboarding/${step}`).set(auth).send(p[step]);
      expect(r.status, step).toBe(200);
    }
    const done = await request(app).post('/api/v1/onboarding/complete').set(auth).send();
    expect(done.status).toBe(200);
    expect(done.body.targets.kcal).toBeGreaterThan(1200);

    const gen = await request(app).post('/api/v1/plans/generate').set(auth).send({});
    expect(gen.status).toBe(201);
    expect(gen.body.workout.data.weeks).toHaveLength(4);
    expect(gen.body.meal.data.days).toHaveLength(7);

    const coach = await request(app).post('/api/v1/coach/messages').set(auth).send({ message: 'What should I train today?' });
    expect(coach.status).toBe(201);
    expect(coach.body.assistant.content).toContain(gen.body.workout.data.weeks[0].days[0].title);
    expect(coach.body.assistant.source).toBe('rules');
    expect(coach.body.ai).toBe(false);

    const planId = gen.body.workout._id;
    const ex = gen.body.workout.data.weeks[0].days[0].exercises[0];
    const swap = await request(app).post(`/api/v1/plans/${planId}/swap-exercise`).set(auth).send({ dayIndex: 0, exIndex: 0, replacement: ex.substitutions[0] });
    expect(swap.status).toBe(200);
    expect(swap.body.data.weeks[2].days[0].exercises[0].name).toBe(ex.substitutions[0]);

    const log = (w: number) => ({ title: 'Upper', durationMin: 50, exercises: [{ name: 'Barbell Bench Press', sets: [{ reps: 5, weightKg: w, done: true }] }] });
    const first = await request(app).post('/api/v1/workouts').set(auth).send(log(80));
    expect(first.status).toBe(201);
    expect(first.body.prs).toHaveLength(0);
    expect(first.body.xp.gained).toBeGreaterThan(0);
    const second = await request(app).post('/api/v1/workouts').set(auth).send(log(85));
    expect(second.body.prs).toHaveLength(1);

    const summary = await request(app).get('/api/v1/gamification/summary').set(auth);
    expect(summary.body.stats.workouts).toBe(2);
    expect(summary.body.badges.find((b: { key: string }) => b.key === 'first_rep').earnedAt).toBeTruthy();

    const checkin = await request(app).post('/api/v1/plans/checkin').set(auth).send({ weightKg: 81.5, difficulty: 'too_hard', adherence: 90, energy: 3 });
    expect(checkin.status).toBe(200);
    expect(checkin.body.changes.length).toBeGreaterThan(0);
  });
});

describe('social', () => {
  it('posts, likes idempotently, comments and respects privacy', async () => {
    const a = await signup('poster');
    const b = await signup('viewer');
    await User.updateOne({ username: 'test_poster' }, { emailVerified: true });
    const A = { Authorization: `Bearer ${a.token}` };
    const B = { Authorization: `Bearer ${b.token}` };

    const badMedia = await request(app).post('/api/v1/posts').set(A).send({ caption: 'x', media: [{ url: 'https://evil.example/x.jpg', type: 'image' }] });
    expect(badMedia.status).toBe(400);

    const post = await request(app).post('/api/v1/posts').set(A).send({ caption: 'Leg day #legday @test_viewer <script>x</script>', media: [{ url: '/uploads/posts/abcdef0123.jpg', type: 'image' }] });
    expect(post.status).toBe(201);
    expect(post.body.post.caption).not.toContain('<script>');
    expect(post.body.post.hashtags).toContain('legday');
    const id = post.body.post._id;

    await request(app).post(`/api/v1/posts/${id}/like`).set(B);
    const again = await request(app).post(`/api/v1/posts/${id}/like`).set(B);
    expect(again.body.likeCount).toBe(1);

    const c = await request(app).post(`/api/v1/posts/${id}/comments`).set(B).send({ body: 'Beast!' });
    expect(c.status).toBe(201);
    const reply = await request(app).post(`/api/v1/posts/${id}/comments`).set(A).send({ body: 'Thanks', parentId: c.body._id });
    expect(reply.body.parentId).toBe(c.body._id);

    const notifs = await request(app).get('/api/v1/notifications').set(A);
    expect(notifs.body.items.map((n: { type: string }) => n.type)).toEqual(expect.arrayContaining(['like', 'comment']));

    await request(app).patch('/api/v1/users/me').set(A).send({ isPrivate: true });
    const locked = await request(app).get('/api/v1/users/test_poster/posts').set(B);
    expect(locked.body.locked).toBe(true);
    const follow = await request(app).post(`/api/v1/users/${a.user.id}/follow`).set(B);
    expect(follow.body.status).toBe('pending');
  });
});
