import { Router } from 'express';
import { createClubSchema } from '@fitforge/shared';
import { requireAuth, uid } from '../../middleware/auth';
import { writeLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import { ah, oid } from '../../utils/async';
import { badRequest, conflict, notFound } from '../../utils/AppError';
import { cleanText, escapeRegex, slugify } from '../../utils/text';
import { XPEvent } from '../gamification/model';
import { AUTHOR_FIELDS, User } from '../users/model';
import { Club, ClubMember } from './model';

export const clubsRouter = Router();
clubsRouter.use(requireAuth);

clubsRouter.get(
  '/',
  ah(async (req, res) => {
    const q = String(req.query.q ?? '').trim().slice(0, 40);
    const filter = q ? { $or: [{ name: new RegExp(escapeRegex(q), 'i') }, { tags: q.toLowerCase() }] } : {};
    const [clubs, mine] = await Promise.all([
      Club.find(filter).sort({ memberCount: -1 }).limit(50).lean(),
      ClubMember.find({ userId: uid(req) }).select('clubId role').lean(),
    ]);
    const myMap = new Map(mine.map((m) => [String(m.clubId), m.role]));
    res.json({ items: clubs.map((c) => ({ ...c, myRole: myMap.get(String(c._id)) ?? null })) });
  }),
);

clubsRouter.post(
  '/',
  writeLimiter,
  validate(createClubSchema),
  ah(async (req, res) => {
    const owned = await Club.countDocuments({ ownerId: uid(req) });
    if (owned >= 5) throw badRequest('You can own up to 5 clubs');
    const slug = slugify(req.body.name);
    if (!slug) throw badRequest('Pick a different name');
    if (await Club.exists({ slug })) throw conflict('A club with that name already exists');
    const club = await Club.create({
      ...req.body,
      name: cleanText(req.body.name),
      description: cleanText(req.body.description),
      tags: req.body.tags.map((t: string) => t.toLowerCase()),
      slug,
      ownerId: uid(req),
      memberCount: 1,
    });
    await ClubMember.create({ clubId: club._id, userId: uid(req), role: 'owner' });
    res.status(201).json(club.toObject());
  }),
);

/** Club detail with the weekly XP race among members (the group challenge). */
clubsRouter.get(
  '/:slug',
  ah(async (req, res) => {
    const club = await Club.findOne({ slug: req.params.slug }).lean();
    if (!club) throw notFound('Club');
    const memberIds = (await ClubMember.find({ clubId: club._id }).select('userId').limit(1000).lean()).map((m) => m.userId);
    const since = new Date(Date.now() - 7 * 86400_000);
    const rows = await XPEvent.aggregate<{ _id: unknown; xp: number }>([
      { $match: { userId: { $in: memberIds }, createdAt: { $gte: since } } },
      { $group: { _id: '$userId', xp: { $sum: '$amount' } } },
      { $sort: { xp: -1 } },
      { $limit: 25 },
    ]);
    const users = await User.find({ _id: { $in: memberIds.slice(0, 200) } }).select(AUTHOR_FIELDS).lean();
    const uMap = new Map(users.map((u) => [String(u._id), u]));
    const myRole = (await ClubMember.findOne({ clubId: club._id, userId: uid(req) }).select('role').lean())?.role ?? null;
    res.json({
      club: { ...club, myRole },
      leaderboard: rows.map((r, i) => ({ rank: i + 1, xp: r.xp, user: uMap.get(String(r._id)) })).filter((r) => r.user),
      totalWeeklyXp: rows.reduce((s, r) => s + r.xp, 0),
      members: users.slice(0, 24),
    });
  }),
);

clubsRouter.post(
  '/:id/join',
  ah(async (req, res) => {
    const clubId = oid(req.params.id);
    if (!(await Club.exists({ _id: clubId }))) throw notFound('Club');
    const r = await ClubMember.updateOne({ clubId, userId: uid(req) }, { $setOnInsert: { role: 'member' } }, { upsert: true });
    if (r.upsertedCount) await Club.updateOne({ _id: clubId }, { $inc: { memberCount: 1 } });
    res.json({ joined: true });
  }),
);

clubsRouter.delete(
  '/:id/join',
  ah(async (req, res) => {
    const clubId = oid(req.params.id);
    const m = await ClubMember.findOne({ clubId, userId: uid(req) });
    if (!m) return res.json({ joined: false });
    if (m.role === 'owner') throw badRequest('Owners cannot leave their club');
    await m.deleteOne();
    await Club.updateOne({ _id: clubId, memberCount: { $gt: 0 } }, { $inc: { memberCount: -1 } });
    res.json({ joined: false });
  }),
);
