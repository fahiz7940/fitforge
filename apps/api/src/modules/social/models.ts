import { Schema, model } from 'mongoose';

const mediaSchema = new Schema({ url: String, type: { type: String, enum: ['image', 'video'] }, w: Number, h: Number }, { _id: false });

const postSchema = new Schema(
  {
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    media: { type: [mediaSchema], default: [] },
    caption: { type: String, default: '' },
    hashtags: { type: [String], default: [] },
    mentions: { type: [Schema.Types.ObjectId], default: [] },
    likeCount: { type: Number, default: 0 },
    commentCount: { type: Number, default: 0 },
    saveCount: { type: Number, default: 0 },
    challengeId: { type: Schema.Types.ObjectId, ref: 'Challenge' },
    workoutLogId: { type: Schema.Types.ObjectId, ref: 'WorkoutLog' },
    hiddenAt: { type: Date },
  },
  { timestamps: true },
);
postSchema.index({ authorId: 1, createdAt: -1, _id: -1 });
postSchema.index({ createdAt: -1, _id: -1 });
postSchema.index({ hashtags: 1, createdAt: -1 });
postSchema.index({ challengeId: 1 });

const commentSchema = new Schema(
  {
    postId: { type: Schema.Types.ObjectId, ref: 'Post', required: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    parentId: { type: Schema.Types.ObjectId, ref: 'Comment', default: null },
    body: { type: String, required: true },
    likeCount: { type: Number, default: 0 },
    replyCount: { type: Number, default: 0 },
    deletedAt: { type: Date },
  },
  { timestamps: true },
);
commentSchema.index({ postId: 1, parentId: 1, createdAt: 1, _id: 1 });

const likeSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
    targetType: { type: String, enum: ['post', 'comment'], required: true },
  },
  { timestamps: true },
);
likeSchema.index({ targetId: 1, userId: 1 }, { unique: true });
likeSchema.index({ userId: 1, createdAt: -1 });

const bookmarkSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    postId: { type: Schema.Types.ObjectId, ref: 'Post', required: true },
  },
  { timestamps: true },
);
bookmarkSchema.index({ userId: 1, postId: 1 }, { unique: true });
bookmarkSchema.index({ userId: 1, createdAt: -1, _id: -1 });

const followSchema = new Schema(
  {
    followerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    followeeId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['active', 'pending'], default: 'active' },
  },
  { timestamps: true },
);
followSchema.index({ followerId: 1, followeeId: 1 }, { unique: true });
followSchema.index({ followeeId: 1, status: 1, createdAt: -1 });
followSchema.index({ followerId: 1, status: 1, createdAt: -1 });

const blockSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    targetId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: ['block', 'mute'], required: true },
  },
  { timestamps: true },
);
blockSchema.index({ userId: 1, targetId: 1, kind: 1 }, { unique: true });
blockSchema.index({ targetId: 1, kind: 1 });

const storySchema = new Schema(
  {
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    media: { type: mediaSchema, required: true },
    caption: { type: String, default: '' },
    viewers: { type: [Schema.Types.ObjectId], default: [] },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);
storySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
storySchema.index({ authorId: 1, createdAt: -1 });

const reportSchema = new Schema(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['post', 'comment', 'user', 'story'], required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
    reason: { type: String, required: true },
    note: { type: String, default: '' },
    status: { type: String, enum: ['open', 'actioned', 'dismissed'], default: 'open' },
    handledBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);
reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ reporterId: 1, targetId: 1 }, { unique: true });

export const Post = model('Post', postSchema);
export const Comment = model('Comment', commentSchema);
export const Like = model('Like', likeSchema);
export const Bookmark = model('Bookmark', bookmarkSchema);
export const Follow = model('Follow', followSchema);
export const Block = model('Block', blockSchema);
export const Story = model('Story', storySchema);
export const Report = model('Report', reportSchema);
