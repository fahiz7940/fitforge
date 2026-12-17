import type { Types } from 'mongoose';
import { emitTo } from '../../realtime/io';
import { AUTHOR_FIELDS, User } from '../users/model';
import { Notification } from './model';

type NotifType =
  | 'like' | 'comment' | 'reply' | 'follow' | 'follow_request' | 'mention' | 'challenge' | 'badge' | 'pr' | 'level' | 'recap' | 'system';

/**
 * Creates a notification and pushes it over Socket.IO. Self-notifications are skipped.
 * Likes and follows are de-duplicated per (actor, target) so toggling doesn't spam.
 */
export async function notify(
  userId: Types.ObjectId | string,
  n: { type: NotifType; actorId?: Types.ObjectId | string; postId?: Types.ObjectId | string; text?: string },
): Promise<void> {
  if (n.actorId && String(n.actorId) === String(userId)) return;
  let doc;
  if (n.type === 'like' || n.type === 'follow') {
    doc = await Notification.findOneAndUpdate(
      { userId, actorId: n.actorId, type: n.type, postId: n.postId ?? null },
      { $set: { text: n.text ?? '', readAt: null, createdAt: new Date() } },
      { upsert: true, new: true, lean: true, timestamps: false },
    );
  } else {
    doc = (await Notification.create({ userId, ...n })).toObject();
  }
  const actor = n.actorId ? await User.findById(n.actorId).select(AUTHOR_FIELDS).lean() : null;
  emitTo(`user:${userId}`, 'notification:new', { ...doc, actor });
}

export async function unreadCount(userId: Types.ObjectId): Promise<number> {
  return Notification.countDocuments({ userId, readAt: null });
}
