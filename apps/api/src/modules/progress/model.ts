import { Schema, model } from 'mongoose';

const bodyMetricSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, default: Date.now },
    weightKg: Number,
    waist: Number,
    chest: Number,
    hips: Number,
    arm: Number,
    thigh: Number,
    photoUrl: String,
  },
  { timestamps: true },
);
bodyMetricSchema.index({ userId: 1, date: -1 });

export const BodyMetric = model('BodyMetric', bodyMetricSchema);
