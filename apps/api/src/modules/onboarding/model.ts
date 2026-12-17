import { Schema, model } from 'mongoose';

/** Onboarding answers (one per user). Each step is stored as soon as it's completed so the wizard can resume. */
const profileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    goal: { type: Schema.Types.Mixed },
    body: { type: Schema.Types.Mixed },
    training: { type: Schema.Types.Mixed },
    nutrition: { type: Schema.Types.Mixed },
    lifestyle: { type: Schema.Types.Mixed },
    step: { type: Number, default: 0 },
    completedAt: { type: Date },
    riskFlags: [{ code: String, severity: { type: String, enum: ['info', 'warn', 'block'] }, message: String, _id: false }],
    targets: {
      kcal: Number,
      protein: Number,
      carbs: Number,
      fat: Number,
      waterMl: Number,
      bmr: Number,
      tdee: Number,
      adjustmentPct: Number,
      weeklyChangeKg: Number,
    },
  },
  { timestamps: true },
);

export const Profile = model('Profile', profileSchema);
