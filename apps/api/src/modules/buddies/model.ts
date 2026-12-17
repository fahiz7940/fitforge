import { Schema, model } from 'mongoose';

const buddyPrefsSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    visible: { type: Boolean, default: false },
    city: { type: String, default: '' },
    cityLower: { type: String, default: '' },
    schedule: { type: [String], default: [] },
    interests: { type: [String], default: [] },
    bio: { type: String, default: '' },
    goalPhysique: { type: String, default: '' },
  },
  { timestamps: true },
);
buddyPrefsSchema.index({ visible: 1, goalPhysique: 1 });

export const BuddyPrefs = model('BuddyPrefs', buddyPrefsSchema);
