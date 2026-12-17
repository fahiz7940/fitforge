import { Router } from 'express';
import type { Types } from 'mongoose';
import { updateMeSchema } from '@fitforge/shared';
import { requireAuth, uid } from '../../middleware/auth';
import { writeLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { ah, oid } from '../../utils/async';
import { badRequest, conflict, notFound } from '../../utils/AppError';
import { cursorFilter, page, parseLimit } from '../../utils/cursor';
import { cleanText, escapeRegex } from '../../utils/text';
import { badgeCatalogue } from '../gamification/service';
import { UserBadge } from '../gamification/model';
import { checkBadges } from '../gamification/service';
import { notify } from '../notifications/service';
import { canViewAuthor, hiddenUserIds, hydratePosts, isBlockedEitherWay } from '../social/access';
import { Block, Bookmark, Follow, Post } from '../social/models';
import { AUTHOR_FIELDS, PUBLIC_USER_FIELDS, User, toMe, type UserDoc } from './model';

export const usersRouter = Router();
usersRouter.use(requireAuth);

/* ---------- Me ---------- */
usersRouter.get(
  '/me',
  ah(async (req, res) => {
    const u = (await User.findById(uid(req)).select('+passwordHash').lean()) as UserDoc | null;
    if (!u) throw notFound('Account');
    res.json(toMe(u));
  }),
);

usersRouter.patch(
  '/me',
  validate(updateMeSchema),
  ah(async (req, res) => {
    const update: Record<string, unknown> = {};
    const b = req.body;
    if (b.name !== undefined) update.name = cleanText(b.name);
    if (b.bio !== undefined) update.bio = cleanText(b.bio);
    if (b.avatarUrl !== undefined) {
      if (b.avatarUrl && !/^(\/uploads\/|https:\/\/)/.test(b.avatarUrl)) throw badRequest('Invalid avatar');
      update.avatarUrl = b.avatarUrl;
    }
    if (b.isPrivate !== undefined) update.isPrivate = b.isPrivate;
    if (b.username !== undefined) {
      const lower = b.username.toLowerCase();
      if (await User.exists({ usernameLower: lower, _id: { $ne: uid(req) } })) throw conflict('That username is taken');
      update.username = b.username;
      update.usernameLower = lower;
    }
    if (b.settings) for (const [k, v] of Object.entries(b.settings)) if (v !== undefined) update[`settings.${k}`] = v;
    const u = (await User.findByIdAndUpdate(uid(req), update, { new: true }).select('+passwordHash').lean()) as UserDoc | null;
    // Going public auto-approves pending follow requests.
    if (b.isPrivate === false) {
      const pending = await Follow.find({ followeeId: uid(req), status: 'pending' }).lean();
      if (pending.length) {
        await Follow.updateMany({ followeeId: uid(req), status: 'pending' }, { status: 'active' });
        await User.updateOne({ _id: uid(req) }, { $inc: { 'stats.followers': pending.length } });
        await User.updateMany({ _id: { $in: pending.map((p) => p.followerId) } }, { $inc: { 'stats.following': 1 } });
      }
    }
    res.json(toMe(u!));
  }),
);

usersRouter.get(
  '/me/saved',
  ah(async (req, res) => {
    const limit = parseLimit(req.query.limit, 18);
    const docs = await Bookmark.find({ userId: uid(req), ...cursorFilter(req.query.cursor) }).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean();
    const { items, nextCursor } = page(docs, limit);
    const posts = await Post.find({ _id: { $in: items.map((b) => b.postId) }, hiddenAt: null }).lean();
    const order = new Map(items.map((b, i) => [String(b.postId), i]));
    posts.sort((a, b) => (order.get(String(a._id)) ?? 0) - (order.get(String(b._id)) ?? 0));
    res.json({ items: await hydratePosts(posts, uid(req)), nextCursor });
  }),
);

usersRouter.get(
  '/me/follow-requests',
  ah(async (req, res) => {
    const reqs = await Follow.find({ followeeId: uid(req), status: 'pending' }).sort({ createdAt: -1 }).limit(100).lean();
    const users = await User.find({ _id: { $in: reqs.map((r) => r.followerId) } }).select(AUTHOR_FIELDS).lean();
    const map = new Map(users.map((u) => [String(u._id), u]));
    res.json({ items: reqs.map((r) => ({ _id: r._id, user: map.get(String(r.followerId)), createdAt: r.createdAt })).filter((r) => r.user) });
  }),
);

usersRouter.post(
  '/me/follow-requests/:id/:action(accept|reject)',
  ah(async (req, res) => {
    const f = await Follow.findOne({ _id: oid(req.params.id), followeeId: uid(req), status: 'pending' });
    if (!f) throw notFound('Request');
    if (req.params.action === 'accept') {
      f.status = 'active';
      await f.save();
      await User.updateOne({ _id: uid(req) }, { $inc: { 'stats.followers': 1 } });
      await User.updateOne({ _id: f.followerId }, { $inc: { 'stats.following': 1 } });
      await notify(f.followerId, { type: 'follow', actorId: uid(req), text: 'accepted your follow request' });
      await checkBadges(uid(req));
    } else await f.deleteOne();
    res.json({ ok: true });
  }),
);

usersRouter.get(
  '/me/blocked',
  ah(async (req, res) => {
    const rows = await Block.find({ userId: uid(req) }).lean();
    const users = await User.find({ _id: { $in: rows.map((r) => r.targetId) } }).select(AUTHOR_FIELDS).lean();
    const map = new Map(users.map((u) => [String(u._id), u]));
    res.json({ items: rows.map((r) => ({ kind: r.kind, user: map.get(String(r.targetId)) })).filter((r) => r.user) });
  }),
);

/* ---------- Discovery ---------- */
usersRouter.get(
  '/search',
  ah(async (req, res) => {
    const q = String(req.query.q ?? '').trim().slice(0, 40);
    if (q.length < 1) return res.json({ items: [] });
    const hidden = await hiddenUserIds(uid(req));
    const rx = new RegExp(`^${escapeRegex(q.toLowerCase())}`);
    const items = await User.find({ $or: [{ usernameLower: rx }, { name: new RegExp(escapeRegex(q), 'i') }], _id: { $nin: hidden } })
      .select(AUTHOR_FIELDS)
      .limit(20)
      .lean();
    res.json({ items });
  }),
);

/** People you may know: same goal first, then most-followed, excluding people you already follow. */
usersRouter.get(
  '/suggested',
  ah(async (req, res) => {
    const me = await User.findById(uid(req)).select('goalPhysique').lean();
    const following = (await Follow.find({ followerId: uid(req) }).select('followeeId').lean()).map((f) => f.followeeId);
    const exclude = [...following, ...(await hiddenUserIds(uid(req))), uid(req)];
    const sameGoal = me?.goalPhysique
      ? await User.find({ _id: { $nin: exclude }, goalPhysique: me.goalPhysique }).select(`${AUTHOR_FIELDS} goalPhysique stats.followers`).sort({ 'stats.followers': -1 }).limit(8).lean()
      : [];
    const popular = await User.find({ _id: { $nin: [...exclude, ...sameGoal.map((u) => u._id)] } })
      .select(`${AUTHOR_FIELDS} goalPhysique stats.followers`)
      .sort({ 'stats.followers': -1, xp: -1 })
      .limit(12 - sameGoal.length)
      .lean();
    res.json({ items: [...sameGoal.map((u) => ({ ...u, reason: 'Same goal as you' })), ...popular.map((u) => ({ ...u, reason: 'Popular on FitForge' }))] });
  }),
);

/* ---------- Profiles ---------- */
async function findByUsername(username: string) {
  const u = await User.findOne({ usernameLower: username.toLowerCase() }).select(PUBLIC_USER_FIELDS).lean();
  if (!u) throw notFound('User');
  return u;
}

async function relationship(me: Types.ObjectId, them: Types.ObjectId) {
  const [out, inc, blocked, muted] = await Promise.all([
    Follow.findOne({ followerId: me, followeeId: them }).select('status').lean(),
    Follow.findOne({ followerId: them, followeeId: me, status: 'active' }).select('_id').lean(),
    Block.exists({ userId: me, targetId: them, kind: 'block' }),
    Block.exists({ userId: me, targetId: them, kind: 'mute' }),
  ]);
  return { following: out?.status ?? null, followsYou: Boolean(inc), blocked: Boolean(blocked), muted: Boolean(muted) };
}

usersRouter.get(
  '/:username',
  ah(async (req, res) => {
    const u = await findByUsername(req.params.username);
    if (String(u._id) !== String(uid(req)) && (await Block.exists({ userId: u._id, targetId: uid(req), kind: 'block' }))) throw notFound('User');
    const canView = await canViewAuthor(uid(req), u);
    const owned = await UserBadge.find({ userId: u._id }).lean();
    res.json({
      user: u,
      isMe: String(u._id) === String(uid(req)),
      canView,
      relationship: await relationship(uid(req), u._id),
      badges: badgeCatalogue(new Map(owned.map((b) => [b.key, b.earnedAt]))).filter((b) => b.earnedAt),
    });
  }),
);

usersRouter.get(
  '/:username/posts',
  ah(async (req, res) => {
    const u = await findByUsername(req.params.username);
    if (!(await canViewAuthor(uid(req), u))) return res.json({ items: [], nextCursor: null, locked: true });
    const limit = parseLimit(req.query.limit, 18);
    const docs = await Post.find({ authorId: u._id, hiddenAt: null, ...cursorFilter(req.query.cursor) }).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean();
    const { items, nextCursor } = page(docs, limit);
    res.json({ items: await hydratePosts(items, uid(req)), nextCursor });
  }),
);

usersRouter.get(
  '/:username/:list(followers|following)',
  ah(async (req, res) => {
    const u = await findByUsername(req.params.username);
    if (!(await canViewAuthor(uid(req), u))) return res.json({ items: [], nextCursor: null, locked: true });
    const limit = parseLimit(req.query.limit, 30);
    const isFollowers = req.params.list === 'followers';
    const filter = isFollowers ? { followeeId: u._id, status: 'active' } : { followerId: u._id, status: 'active' };
    const docs = await Follow.find({ ...filter, ...cursorFilter(req.query.cursor) }).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean();
    const { items, nextCursor } = page(docs, limit);
    const ids = items.map((f) => (isFollowers ? f.followerId : f.followeeId));
    const [users, myFollows] = await Promise.all([
      User.find({ _id: { $in: ids } }).select(AUTHOR_FIELDS).lean(),
      Follow.find({ followerId: uid(req), followeeId: { $in: ids } }).select('followeeId status').lean(),
    ]);
    const fMap = new Map(myFollows.map((f) => [String(f.followeeId), f.status]));
    const uMap = new Map(users.map((x) => [String(x._id), x]));
    res.json({
      items: ids.map((id) => uMap.get(String(id))).filter(Boolean).map((x) => ({ ...x!, viewerFollowing: fMap.get(String(x!._id)) ?? null })),
      nextCursor,
    });
  }),
);

/* ---------- Follow / block / mute ---------- */
usersRouter.post(
  '/:id/follow',
  writeLimiter,
  ah(async (req, res) => {
    const target = await User.findById(oid(req.params.id)).select('_id isPrivate').lean();
    if (!target) throw notFound('User');
    if (String(target._id) === String(uid(req))) throw badRequest("You can't follow yourself");
    if (await isBlockedEitherWay(uid(req), target._id)) throw notFound('User');
    const status = target.isPrivate ? 'pending' : 'active';
    try {
      await Follow.create({ followerId: uid(req), followeeId: target._id, status });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        const f = await Follow.findOne({ followerId: uid(req), followeeId: target._id }).lean();
        return res.json({ status: f?.status });
      }
      throw err;
    }
    if (status === 'active') {
      await User.updateOne({ _id: uid(req) }, { $inc: { 'stats.following': 1 } });
      await User.updateOne({ _id: target._id }, { $inc: { 'stats.followers': 1 } });
      await notify(target._id, { type: 'follow', actorId: uid(req), text: 'started following you' });
      await checkBadges(target._id);
    } else await notify(target._id, { type: 'follow_request', actorId: uid(req), text: 'requested to follow you' });
    res.json({ status });
  }),
);

usersRouter.delete(
  '/:id/follow',
  ah(async (req, res) => {
    const f = await Follow.findOneAndDelete({ followerId: uid(req), followeeId: oid(req.params.id) }).lean();
    if (f?.status === 'active') {
      await User.updateOne({ _id: uid(req), 'stats.following': { $gt: 0 } }, { $inc: { 'stats.following': -1 } });
      await User.updateOne({ _id: f.followeeId, 'stats.followers': { $gt: 0 } }, { $inc: { 'stats.followers': -1 } });
    }
    res.json({ status: null });
  }),
);

/** Remove someone from your followers. */
usersRouter.delete(
  '/:id/follower',
  ah(async (req, res) => {
    const f = await Follow.findOneAndDelete({ followerId: oid(req.params.id), followeeId: uid(req) }).lean();
    if (f?.status === 'active') {
      await User.updateOne({ _id: uid(req), 'stats.followers': { $gt: 0 } }, { $inc: { 'stats.followers': -1 } });
      await User.updateOne({ _id: f.followerId, 'stats.following': { $gt: 0 } }, { $inc: { 'stats.following': -1 } });
    }
    res.json({ ok: true });
  }),
);

for (const kind of ['block', 'mute'] as const) {
  usersRouter.post(
    `/:id/${kind}`,
    ah(async (req, res) => {
      const target = oid(req.params.id);
      if (String(target) === String(uid(req))) throw badRequest(`You can't ${kind} yourself`);
      await Block.updateOne({ userId: uid(req), targetId: target, kind }, {}, { upsert: true });
      if (kind === 'block') {
        // Blocking severs follows in both directions.
        for (const [a, b] of [[uid(req), target], [target, uid(req)]] as const) {
          const f = await Follow.findOneAndDelete({ followerId: a, followeeId: b }).lean();
          if (f?.status === 'active') {
            await User.updateOne({ _id: a, 'stats.following': { $gt: 0 } }, { $inc: { 'stats.following': -1 } });
            await User.updateOne({ _id: b, 'stats.followers': { $gt: 0 } }, { $inc: { 'stats.followers': -1 } });
          }
        }
      }
      res.json({ [kind === 'block' ? 'blocked' : 'muted']: true });
    }),
  );
  usersRouter.delete(
    `/:id/${kind}`,
    ah(async (req, res) => {
      await Block.deleteOne({ userId: uid(req), targetId: oid(req.params.id), kind });
      res.json({ [kind === 'block' ? 'blocked' : 'muted']: false });
    }),
  );
}
