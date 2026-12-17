import { Router } from 'express';
import { createStorySchema } from '@fitforge/shared';
import { requireAuth, uid } from '../../middleware/auth';
import { writeLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { ah, oid } from '../../utils/async';
import { badRequest, forbidden, notFound } from '../../utils/AppError';
import { cleanText } from '../../utils/text';
import { AUTHOR_FIELDS, User } from '../users/model';
import { followingIds, hiddenUserIds } from './access';
import { Story } from './models';

export const storiesRouter = Router();
storiesRouter.use(requireAuth);

const MEDIA_URL = /^(\/uploads\/[a-z0-9_-]+\/[a-f0-9]+\.[a-z0-9]+|https:\/\/res\.cloudinary\.com\/.+)$/i;

/** Story tray: you + people you follow, grouped by author, unseen first. */
storiesRouter.get(
  '/',
  ah(async (req, res) => {
    const me = uid(req);
    const hidden = new Set((await hiddenUserIds(me)).map(String));
    const authors = [me, ...(await followingIds(me))].filter((id) => !hidden.has(String(id)));
    const stories = await Story.find({ authorId: { $in: authors }, expiresAt: { $gt: new Date() } })
      .sort({ createdAt: 1 })
      .select('authorId media caption createdAt expiresAt viewers')
      .lean();
    const users = await User.find({ _id: { $in: [...new Set(stories.map((s) => String(s.authorId)))] } }).select(AUTHOR_FIELDS).lean();
    const uMap = new Map(users.map((u) => [String(u._id), u]));
    const groups = new Map<string, { author: unknown; stories: unknown[]; hasUnseen: boolean; latest: Date }>();
    for (const s of stories) {
      const k = String(s.authorId);
      const g = groups.get(k) ?? { author: uMap.get(k), stories: [], hasUnseen: false, latest: s.createdAt };
      const seen = s.viewers.some((v) => String(v) === String(me));
      g.stories.push({ _id: s._id, media: s.media, caption: s.caption, createdAt: s.createdAt, seen, viewCount: k === String(me) ? s.viewers.length : undefined });
      g.hasUnseen ||= !seen;
      g.latest = s.createdAt;
      groups.set(k, g);
    }
    const list = [...groups.entries()].filter(([, g]) => g.author).map(([k, g]) => ({ ...g, isMe: k === String(me) }));
    list.sort((a, b) => Number(b.isMe) - Number(a.isMe) || Number(b.hasUnseen) - Number(a.hasUnseen) || b.latest.getTime() - a.latest.getTime());
    res.json({ items: list });
  }),
);

storiesRouter.post(
  '/',
  writeLimiter,
  validate(createStorySchema),
  ah(async (req, res) => {
    if (!MEDIA_URL.test(req.body.media.url)) throw badRequest('Media must be uploaded through FitForge');
    const user = await User.findById(uid(req)).select('emailVerified').lean();
    if (!user?.emailVerified) throw forbidden('Verify your email to post stories');
    const story = await Story.create({
      authorId: uid(req),
      media: req.body.media,
      caption: cleanText(req.body.caption),
      expiresAt: new Date(Date.now() + 24 * 3600_000),
    });
    res.status(201).json(story.toObject());
  }),
);

storiesRouter.post(
  '/:id/view',
  ah(async (req, res) => {
    await Story.updateOne({ _id: oid(req.params.id), 'viewers.999': { $exists: false } }, { $addToSet: { viewers: uid(req) } });
    res.json({ ok: true });
  }),
);

storiesRouter.get(
  '/:id/viewers',
  ah(async (req, res) => {
    const s = await Story.findOne({ _id: oid(req.params.id), authorId: uid(req) }).select('viewers').lean();
    if (!s) throw notFound('Story');
    const users = await User.find({ _id: { $in: s.viewers.slice(-200) } }).select(AUTHOR_FIELDS).lean();
    res.json({ items: users });
  }),
);

storiesRouter.delete(
  '/:id',
  ah(async (req, res) => {
    const r = await Story.deleteOne({ _id: oid(req.params.id), authorId: uid(req) });
    if (!r.deletedCount) throw notFound('Story');
    res.status(204).end();
  }),
);
