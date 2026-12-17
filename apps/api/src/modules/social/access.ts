import { Types } from 'mongoose';
import { AUTHOR_FIELDS, User } from '../users/model';
import { Block, Bookmark, Follow, Like } from './models';

/** Users hidden from the viewer: anyone they blocked or muted, and anyone who blocked them. */
export async function hiddenUserIds(viewerId: Types.ObjectId): Promise<Types.ObjectId[]> {
  const [mine, blockedMe] = await Promise.all([
    Block.find({ userId: viewerId }).select('targetId').lean(),
    Block.find({ targetId: viewerId, kind: 'block' }).select('userId').lean(),
  ]);
  return [...mine.map((b) => b.targetId), ...blockedMe.map((b) => b.userId)];
}

export async function isBlockedEitherWay(a: Types.ObjectId, b: Types.ObjectId): Promise<boolean> {
  return Boolean(
    await Block.exists({ kind: 'block', $or: [{ userId: a, targetId: b }, { userId: b, targetId: a }] }),
  );
}

/** Whether `viewer` may see content by `author` (privacy + blocks). */
export async function canViewAuthor(viewerId: Types.ObjectId, author: { _id: Types.ObjectId; isPrivate?: boolean }): Promise<boolean> {
  if (String(viewerId) === String(author._id)) return true;
  if (await isBlockedEitherWay(viewerId, author._id)) return false;
  if (!author.isPrivate) return true;
  return Boolean(await Follow.exists({ followerId: viewerId, followeeId: author._id, status: 'active' }));
}

export async function followingIds(userId: Types.ObjectId): Promise<Types.ObjectId[]> {
  return (await Follow.find({ followerId: userId, status: 'active' }).select('followeeId').lean()).map((f) => f.followeeId);
}

type PostLike = { _id: Types.ObjectId; authorId: Types.ObjectId };

/** Batch-hydrates posts with author, viewerLiked and viewerSaved. 3 queries total regardless of page size. */
export async function hydratePosts<T extends PostLike>(posts: T[], viewerId: Types.ObjectId) {
  if (!posts.length) return [];
  const ids = posts.map((p) => p._id);
  const [authors, likes, saves] = await Promise.all([
    User.find({ _id: { $in: [...new Set(posts.map((p) => String(p.authorId)))] } }).select(AUTHOR_FIELDS).lean(),
    Like.find({ userId: viewerId, targetId: { $in: ids } }).select('targetId').lean(),
    Bookmark.find({ userId: viewerId, postId: { $in: ids } }).select('postId').lean(),
  ]);
  const aMap = new Map(authors.map((a) => [String(a._id), a]));
  const liked = new Set(likes.map((l) => String(l.targetId)));
  const saved = new Set(saves.map((s) => String(s.postId)));
  return posts
    .map((p) => ({ ...p, author: aMap.get(String(p.authorId)) ?? null, viewerLiked: liked.has(String(p._id)), viewerSaved: saved.has(String(p._id)) }))
    .filter((p) => p.author);
}

/** Resolve @mentions to user ids (case-insensitive). */
export async function resolveMentions(usernames: string[]): Promise<Types.ObjectId[]> {
  if (!usernames.length) return [];
  return (await User.find({ usernameLower: { $in: usernames } }).select('_id').lean()).map((u) => u._id);
}

export const toOid = (v: string) => new Types.ObjectId(v);
