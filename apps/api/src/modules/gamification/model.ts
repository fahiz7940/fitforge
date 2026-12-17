import { Schema, model } from 'mongoose';

/** Ledger of XP awards. The unique index makes awarding idempotent (same source+ref can't pay twice). */
const xpEventSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    source: { type: String, required: true },
    refId: { type: String, required: true },
    amount: { type: Number, required: true },
  },
  { timestamps: true },
);
xpEventSchema.index({ userId: 1, source: 1, refId: 1 }, { unique: true });
xpEventSchema.index({ createdAt: -1, userId: 1 });

/** Badge definitions are static (see badges.ts); this stores which ones a user earned. */
const userBadgeSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  key: { type: String, required: true },
  earnedAt: { type: Date, default: Date.now },
});
userBadgeSchema.index({ userId: 1, key: 1 }, { unique: true });

export const XPEvent = model('XPEvent', xpEventSchema);
export const UserBadge = model('UserBadge', userBadgeSchema);
