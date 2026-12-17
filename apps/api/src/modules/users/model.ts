import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false },
    googleId: { type: String },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    emailVerified: { type: Boolean, default: false },
    username: { type: String, required: true, trim: true },
    usernameLower: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    avatarUrl: { type: String, default: '' },
    bio: { type: String, default: '' },
    isPrivate: { type: Boolean, default: false },
    xp: { type: Number, default: 0 },
    level: { type: Number, default: 1 },
    streak: {
      current: { type: Number, default: 0 },
      longest: { type: Number, default: 0 },
      lastActiveDay: { type: String, default: '' },
    },
    stats: {
      workouts: { type: Number, default: 0 },
      posts: { type: Number, default: 0 },
      followers: { type: Number, default: 0 },
      following: { type: Number, default: 0 },
      prs: { type: Number, default: 0 },
      challengesCompleted: { type: Number, default: 0 },
    },
    settings: {
      units: { type: String, enum: ['metric', 'imperial'], default: 'metric' },
      theme: { type: String, enum: ['dark', 'light', 'system'], default: 'dark' },
      weeklyRecap: { type: Boolean, default: true },
    },
    goalPhysique: { type: String, default: '' },
    onboardingCompleted: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    failedLogins: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

userSchema.index({ googleId: 1 }, { unique: true, partialFilterExpression: { googleId: { $type: 'string' } } });
userSchema.index({ xp: -1 });
userSchema.index({ 'stats.followers': -1 });
userSchema.index({ name: 'text', username: 'text' });

export type UserDoc = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId; createdAt: Date };
export const User = model('User', userSchema);

/** Fields safe to show other users. */
export const PUBLIC_USER_FIELDS = '_id username name avatarUrl bio isPrivate level xp streak stats goalPhysique createdAt';
/** Compact author projection used in feeds/comments. */
export const AUTHOR_FIELDS = '_id username name avatarUrl level';

export function toMe(u: UserDoc) {
  return {
    id: String(u._id),
    email: u.email,
    username: u.username,
    name: u.name,
    avatarUrl: u.avatarUrl,
    bio: u.bio,
    role: u.role,
    emailVerified: u.emailVerified,
    isPrivate: u.isPrivate,
    xp: u.xp,
    level: u.level,
    streak: u.streak,
    stats: u.stats,
    settings: u.settings,
    goalPhysique: u.goalPhysique,
    onboardingCompleted: u.onboardingCompleted,
    hasPassword: Boolean((u as { passwordHash?: string }).passwordHash),
    createdAt: u.createdAt,
  };
}
