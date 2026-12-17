import { Schema, model } from 'mongoose';

/**
 * A generated plan. `data` holds validated JSON (see plans/types.ts).
 * Only one plan per kind is `active` per user; regenerating archives the previous one.
 */
const planSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: ['workout', 'meal'], required: true },
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
    version: { type: Number, default: 1 },
    source: { type: String, enum: ['ai', 'rules'], default: 'rules' },
    inputsHash: { type: String },
    targets: { kcal: Number, protein: Number, carbs: Number, fat: Number, waterMl: Number },
    data: { type: Schema.Types.Mixed, required: true },
    disclaimers: [String],
    lastCheckinAt: { type: Date },
  },
  { timestamps: true },
);
planSchema.index({ userId: 1, kind: 1, status: 1 });

export const Plan = model('Plan', planSchema);
