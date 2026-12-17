import { Schema, model } from 'mongoose';

const setSchema = new Schema(
  { reps: Number, weightKg: Number, rpe: Number, done: { type: Boolean, default: true }, isPR: { type: Boolean, default: false } },
  { _id: false },
);

const workoutLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    planId: { type: Schema.Types.ObjectId, ref: 'Plan' },
    date: { type: Date, default: Date.now },
    title: { type: String, required: true },
    exercises: [{ name: String, sets: [setSchema], _id: false }],
    durationMin: Number,
    volumeKg: { type: Number, default: 0 },
    totalSets: { type: Number, default: 0 },
    prCount: { type: Number, default: 0 },
    notes: { type: String, default: '' },
  },
  { timestamps: true },
);
workoutLogSchema.index({ userId: 1, date: -1, _id: -1 });

const prSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    exercise: { type: String, required: true },
    /** Estimated 1RM (Epley) is the headline PR metric; best set kept for display. */
    e1rm: Number,
    weightKg: Number,
    reps: Number,
    logId: { type: Schema.Types.ObjectId, ref: 'WorkoutLog' },
    achievedAt: Date,
  },
  { timestamps: true },
);
prSchema.index({ userId: 1, exercise: 1 }, { unique: true });

export const WorkoutLog = model('WorkoutLog', workoutLogSchema);
export const PersonalRecord = model('PersonalRecord', prSchema);
