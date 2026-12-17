import { Schema, model } from 'mongoose';

const notificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
    type: {
      type: String,
      enum: ['like', 'comment', 'reply', 'follow', 'follow_request', 'mention', 'challenge', 'badge', 'pr', 'level', 'recap', 'system'],
      required: true,
    },
    postId: { type: Schema.Types.ObjectId, ref: 'Post' },
    text: { type: String, default: '' },
    readAt: { type: Date },
  },
  { timestamps: true },
);
notificationSchema.index({ userId: 1, createdAt: -1, _id: -1 });
notificationSchema.index({ userId: 1, readAt: 1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

export const Notification = model('Notification', notificationSchema);
