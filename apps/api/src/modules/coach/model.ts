import { Schema, model } from 'mongoose';

const coachMessageSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    source: { type: String, enum: ['local', 'claude', 'rules'] },
    content: { type: String, required: true },
  },
  { timestamps: true },
);
coachMessageSchema.index({ userId: 1, createdAt: -1, _id: -1 });

/** Cached AI responses keyed by hash(model + prompt). */
const aiCacheSchema = new Schema({
  key: { type: String, required: true, unique: true },
  value: { type: Schema.Types.Mixed, required: true },
  expiresAt: { type: Date, required: true },
});
aiCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/** Per-user per-day AI call counter (quota). */
const aiUsageSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true },
  day: { type: String, required: true },
  count: { type: Number, default: 0 },
});
aiUsageSchema.index({ userId: 1, day: 1 }, { unique: true });

export const CoachMessage = model('CoachMessage', coachMessageSchema);
export const AICache = model('AICache', aiCacheSchema);
export const AIUsage = model('AIUsage', aiUsageSchema);
