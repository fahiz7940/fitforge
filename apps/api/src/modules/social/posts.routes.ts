import { Router } from 'express';
import type { Types } from 'mongoose';
import { XP_RULES, createCommentSchema, createPostSchema } from '@fitforge/shared';
import { requireAuth, uid } from '../../middleware/auth';
import { writeLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { emitTo } from '../../realtime/io';
import { ah, oid } from '../../utils/async';
import { badRequest, forbidden, notFound } from '../../utils/AppError';
import { cursorFilter, page, parseLimit } from '../../utils/cursor';
import { cleanText, extractHashtags, extractMentions } from '../../utils/text';
import { ChallengeEntry } from '../challenges/model';
import { recordActivity } from '../gamification/service';
import { notify } from '../notifications/service';
import { AUTHOR_FIELDS, User } from '../users/model';
import { canViewAuthor, followingIds, hiddenUserIds, hydratePosts, resolveMentions } from './access';
import { Bookmark, Comment, Like, Post } from './models';

export const postsRouter = Router();
postsRouter.use(requireAuth);

const MEDIA_URL = /^(\/uploads\/[a-z0-9_-]+\/[a-f0-9]+\.[a-z0-9]+|https:\/\/res\.cloudinary\.com\/.+)$/i;

async function loadVisiblePost(viewerId: Types.ObjectId, postId: Types.ObjectId) {
  const post = await Post.findOne({ _id: postId, hiddenAt: null }).lean();
  if (!post) throw notFound('Post');
  const author = await User.findById(post.authorId).select('_id isPrivate').lean();
  if (!author || !(await canViewAuthor(viewerId, author))) throw notFound('Post');
  return post;
}

/** Home feed. tab=following → people you follow + you; tab=foryou → recent public posts from everyone. */
postsRouter.get(
  '/feed',
  ah(async (req, res) => {
    const me = uid(req);
    const limit = parseLimit(req.query.limit, 10, 30);
    const hidden = await hiddenUserIds(me);
    let authorFilter: Record<string, unknown>;
    if (req.query.tab === 'foryou') {
      const following = await followingIds(me);
      const privateIds = (await User.find({ isPrivate: true, _id: { $nin: [...following, me] } }).select('_id').lean()).map((u) => u._id);
      authorFilter = { authorId: { $nin: [...hidden, ...privateIds] } };
    } else {
      const following = await followingIds(me);
      authorFilter = { authorId: { $in: [...following, me], $nin: hidden } };
    }
    const docs = await Post.find({ ...authorFilter, hiddenAt: null, ...cursorFilter(req.query.cursor) })
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean();
    const { items, nextCursor } = page(docs, limit);
    res.json({ items: await hydratePosts(items, me), nextCursor });
  }),
);

postsRouter.post(
  '/',
  writeLimiter,
  validate(createPostSchema),
  ah(async (req, res) => {
    const me = uid(req);
    const user = await User.findById(me).select('emailVerified').lean();
    if (!user?.emailVerified) throw forbidden('Verify your email to start posting');
    for (const m of req.body.media) if (!MEDIA_URL.test(m.url)) throw badRequest('Media must be uploaded through FitForge');
    const caption = cleanText(req.body.caption);
    const mentions = await resolveMentions(extractMentions(caption));
    const post = await Post.create({
      authorId: me,
      media: req.body.media,
      caption,
      hashtags: extractHashtags(caption),
      mentions,
      challengeId: req.body.challengeId ? oid(req.body.challengeId, 'challengeId') : undefined,
      workoutLogId: req.body.workoutLogId ? oid(req.body.workoutLogId, 'workoutLogId') : undefined,
    });
    if (post.challengeId) await ChallengeEntry.updateOne({ challengeId: post.challengeId, userId: me }, { proofPostId: post._id });
    await User.updateOne({ _id: me }, { $inc: { 'stats.posts': 1 } });
    for (const m of mentions) await notify(m, { type: 'mention', actorId: me, postId: post._id, text: 'mentioned you in a post' });
    const xp = await recordActivity(me, 'post', String(post._id), XP_RULES.post);
    const [hydrated] = await hydratePosts([post.toObject()], me);
    res.status(201).json({ post: hydrated, xp });
  }),
);

postsRouter.get(
  '/:id',
  ah(async (req, res) => {
    const post = await loadVisiblePost(uid(req), oid(req.params.id));
    const [hydrated] = await hydratePosts([post], uid(req));
    res.json(hydrated);
  }),
);

postsRouter.delete(
  '/:id',
  ah(async (req, res) => {
    const post = await Post.findOne({ _id: oid(req.params.id) });
    if (!post) throw notFound('Post');
    if (String(post.authorId) !== String(uid(req)) && req.auth?.role !== 'admin') throw forbidden();
    await Promise.all([
      Post.deleteOne({ _id: post._id }),
      Comment.deleteMany({ postId: post._id }),
      Like.deleteMany({ targetId: post._id }),
      Bookmark.deleteMany({ postId: post._id }),
      User.updateOne({ _id: post.authorId, 'stats.posts': { $gt: 0 } }, { $inc: { 'stats.posts': -1 } }),
    ]);
    res.status(204).end();
  }),
);

/* ----- Likes (idempotent) ----- */
postsRouter.post(
  '/:id/like',
  writeLimiter,
  ah(async (req, res) => {
    const post = await loadVisiblePost(uid(req), oid(req.params.id));
    try {
      await Like.create({ userId: uid(req), targetId: post._id, targetType: 'post' });
      const updated = await Post.findByIdAndUpdate(post._id, { $inc: { likeCount: 1 } }, { new: true }).select('likeCount').lean();
      await notify(post.authorId, { type: 'like', actorId: uid(req), postId: post._id, text: 'liked your post' });
      return res.json({ liked: true, likeCount: updated?.likeCount ?? post.likeCount + 1 });
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err;
      return res.json({ liked: true, likeCount: post.likeCount });
    }
  }),
);

postsRouter.delete(
  '/:id/like',
  ah(async (req, res) => {
    const postId = oid(req.params.id);
    const r = await Like.deleteOne({ userId: uid(req), targetId: postId });
    const updated = r.deletedCount
      ? await Post.findOneAndUpdate({ _id: postId, likeCount: { $gt: 0 } }, { $inc: { likeCount: -1 } }, { new: true }).select('likeCount').lean()
      : await Post.findById(postId).select('likeCount').lean();
    res.json({ liked: false, likeCount: updated?.likeCount ?? 0 });
  }),
);

postsRouter.get(
  '/:id/likes',
  ah(async (req, res) => {
    const post = await loadVisiblePost(uid(req), oid(req.params.id));
    const limit = parseLimit(req.query.limit, 30);
    const docs = await Like.find({ targetId: post._id, ...cursorFilter(req.query.cursor) }).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean();
    const { items, nextCursor } = page(docs, limit);
    const users = await User.find({ _id: { $in: items.map((l) => l.userId) } }).select(AUTHOR_FIELDS).lean();
    res.json({ items: users, nextCursor });
  }),
);

/* ----- Bookmarks ----- */
postsRouter.post(
  '/:id/save',
  ah(async (req, res) => {
    const post = await loadVisiblePost(uid(req), oid(req.params.id));
    try {
      await Bookmark.create({ userId: uid(req), postId: post._id });
      await Post.updateOne({ _id: post._id }, { $inc: { saveCount: 1 } });
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err;
    }
    res.json({ saved: true });
  }),
);

postsRouter.delete(
  '/:id/save',
  ah(async (req, res) => {
    const r = await Bookmark.deleteOne({ userId: uid(req), postId: oid(req.params.id) });
    if (r.deletedCount) await Post.updateOne({ _id: oid(req.params.id), saveCount: { $gt: 0 } }, { $inc: { saveCount: -1 } });
    res.json({ saved: false });
  }),
);

/* ----- Comments (2-level threads, oldest first) ----- */
postsRouter.get(
  '/:id/comments',
  ah(async (req, res) => {
    const post = await loadVisiblePost(uid(req), oid(req.params.id));
    const parentId = req.query.parentId ? oid(String(req.query.parentId), 'parentId') : null;
    const limit = parseLimit(req.query.limit, 20);
    const hidden = await hiddenUserIds(uid(req));
    const after = req.query.cursor ? JSON.parse(Buffer.from(String(req.query.cursor), 'base64url').toString()) as { t: string; id: string } : null;
    const filter: Record<string, unknown> = { postId: post._id, parentId, authorId: { $nin: hidden } };
    if (after) filter.$or = [{ createdAt: { $gt: new Date(after.t) } }, { createdAt: new Date(after.t), _id: { $gt: oid(after.id) } }];
    const docs = await Comment.find(filter).sort({ createdAt: 1, _id: 1 }).limit(limit + 1).lean();
    const hasMore = docs.length > limit;
    const items = docs.slice(0, limit);
    const last = items[items.length - 1];
    const [authors, likes] = await Promise.all([
      User.find({ _id: { $in: items.map((c) => c.authorId) } }).select(AUTHOR_FIELDS).lean(),
      Like.find({ userId: uid(req), targetId: { $in: items.map((c) => c._id) } }).select('targetId').lean(),
    ]);
    const aMap = new Map(authors.map((a) => [String(a._id), a]));
    const liked = new Set(likes.map((l) => String(l.targetId)));
    res.json({
      items: items.map((c) => ({
        ...c,
        body: c.deletedAt ? '' : c.body,
        author: aMap.get(String(c.authorId)) ?? null,
        viewerLiked: liked.has(String(c._id)),
      })),
      nextCursor: hasMore && last ? Buffer.from(JSON.stringify({ t: last.createdAt.toISOString(), id: String(last._id) })).toString('base64url') : null,
    });
  }),
);

postsRouter.post(
  '/:id/comments',
  writeLimiter,
  validate(createCommentSchema),
  ah(async (req, res) => {
    const me = uid(req);
    const post = await loadVisiblePost(me, oid(req.params.id));
    let parent = null;
    if (req.body.parentId) {
      parent = await Comment.findOne({ _id: oid(req.body.parentId, 'parentId'), postId: post._id }).lean();
      if (!parent) throw notFound('Comment');
      if (parent.parentId) parent = await Comment.findById(parent.parentId).lean(); // flatten deep replies to 2 levels
    }
    const body = cleanText(req.body.body);
    if (!body) throw badRequest('Comment is empty');
    const comment = await Comment.create({ postId: post._id, authorId: me, parentId: parent?._id ?? null, body });
    await Post.updateOne({ _id: post._id }, { $inc: { commentCount: 1 } });
    if (parent) {
      await Comment.updateOne({ _id: parent._id }, { $inc: { replyCount: 1 } });
      await notify(parent.authorId, { type: 'reply', actorId: me, postId: post._id, text: `replied: “${body.slice(0, 60)}”` });
    }
    if (!parent || String(parent.authorId) !== String(post.authorId))
      await notify(post.authorId, { type: 'comment', actorId: me, postId: post._id, text: `commented: “${body.slice(0, 60)}”` });
    for (const m of await resolveMentions(extractMentions(body)))
      await notify(m, { type: 'mention', actorId: me, postId: post._id, text: 'mentioned you in a comment' });
    const author = await User.findById(me).select(AUTHOR_FIELDS).lean();
    const payload = { ...comment.toObject(), author, viewerLiked: false };
    emitTo(`post:${post._id}`, 'comment:new', payload);
    res.status(201).json(payload);
  }),
);

export const commentsRouter = Router();
commentsRouter.use(requireAuth);

commentsRouter.delete(
  '/:id',
  ah(async (req, res) => {
    const c = await Comment.findById(oid(req.params.id));
    if (!c) throw notFound('Comment');
    const post = await Post.findById(c.postId).select('authorId').lean();
    const isOwner = String(c.authorId) === String(uid(req)) || String(post?.authorId) === String(uid(req));
    if (!isOwner && req.auth?.role !== 'admin') throw forbidden();
    if (c.replyCount > 0) {
      c.deletedAt = new Date();
      c.body = '';
      await c.save();
    } else {
      await c.deleteOne();
      await Post.updateOne({ _id: c.postId, commentCount: { $gt: 0 } }, { $inc: { commentCount: -1 } });
      if (c.parentId) await Comment.updateOne({ _id: c.parentId, replyCount: { $gt: 0 } }, { $inc: { replyCount: -1 } });
    }
    res.status(204).end();
  }),
);

commentsRouter.post(
  '/:id/like',
  writeLimiter,
  ah(async (req, res) => {
    const c = await Comment.findById(oid(req.params.id)).lean();
    if (!c) throw notFound('Comment');
    try {
      await Like.create({ userId: uid(req), targetId: c._id, targetType: 'comment' });
      await Comment.updateOne({ _id: c._id }, { $inc: { likeCount: 1 } });
      return res.json({ liked: true, likeCount: c.likeCount + 1 });
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err;
      return res.json({ liked: true, likeCount: c.likeCount });
    }
  }),
);

commentsRouter.delete(
  '/:id/like',
  ah(async (req, res) => {
    const id = oid(req.params.id);
    const r = await Like.deleteOne({ userId: uid(req), targetId: id });
    const c = r.deletedCount
      ? await Comment.findOneAndUpdate({ _id: id, likeCount: { $gt: 0 } }, { $inc: { likeCount: -1 } }, { new: true }).lean()
      : await Comment.findById(id).lean();
    res.json({ liked: false, likeCount: c?.likeCount ?? 0 });
  }),
);
