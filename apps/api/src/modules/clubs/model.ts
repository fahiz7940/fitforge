import { Schema, model } from 'mongoose';

const clubSchema = new Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: '' },
    emoji: { type: String, default: '💪' },
    tags: { type: [String], default: [] },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    memberCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);
clubSchema.index({ memberCount: -1 });
clubSchema.index({ name: 'text', tags: 'text', description: 'text' });

const clubMemberSchema = new Schema(
  {
    clubId: { type: Schema.Types.ObjectId, ref: 'Club', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['owner', 'mod', 'member'], default: 'member' },
  },
  { timestamps: true },
);
clubMemberSchema.index({ clubId: 1, userId: 1 }, { unique: true });
clubMemberSchema.index({ userId: 1 });

export const Club = model('Club', clubSchema);
export const ClubMember = model('ClubMember', clubMemberSchema);
