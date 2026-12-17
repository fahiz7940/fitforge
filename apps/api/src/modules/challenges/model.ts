import { Schema, model } from 'mongoose';

/**
 * Pool challenges have status 'pool' and no day. The daily job clones one into a 'live' challenge for a UTC day.
 * Admins can pre-schedule a challenge for a specific day.
 */
const challengeSchema = new Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    type: { type: String, enum: ['reps', 'steps', 'water', 'duration', 'distance'], required: true },
    target: { type: Number, required: true },
    unit: { type: String, required: true },
    emoji: { type: String, default: '🔥' },
    xpReward: { type: Number, default: 100 },
    day: { type: String },
    status: { type: String, enum: ['pool', 'scheduled', 'live', 'ended'], default: 'pool' },
    poolId: { type: Schema.Types.ObjectId },
    lastUsedDay: { type: String },
    participants: { type: Number, default: 0 },
    completions: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);
challengeSchema.index({ day: 1 }, { unique: true, partialFilterExpression: { day: { $type: 'string' } } });
challengeSchema.index({ status: 1, day: -1 });

const entrySchema = new Schema(
  {
    challengeId: { type: Schema.Types.ObjectId, ref: 'Challenge', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    day: { type: String, required: true },
    progress: { type: Number, default: 0 },
    completedAt: { type: Date },
    proofPostId: { type: Schema.Types.ObjectId, ref: 'Post' },
  },
  { timestamps: true },
);
entrySchema.index({ challengeId: 1, userId: 1 }, { unique: true });
entrySchema.index({ challengeId: 1, progress: -1, completedAt: 1 });
entrySchema.index({ userId: 1, day: -1 });

export const Challenge = model('Challenge', challengeSchema);
export const ChallengeEntry = model('ChallengeEntry', entrySchema);
