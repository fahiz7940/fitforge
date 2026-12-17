import { Schema, model } from 'mongoose';

/** One document per user per day (YYYY-MM-DD in the user's local time, supplied by the client). */
const mealLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    day: { type: String, required: true },
    meals: [{ name: String, kcal: Number, protein: Number, carbs: Number, fat: Number, source: String, _id: false }],
    waterMl: { type: Number, default: 0 },
  },
  { timestamps: true },
);
mealLogSchema.index({ userId: 1, day: 1 }, { unique: true });

export const MealLog = model('MealLog', mealLogSchema);
