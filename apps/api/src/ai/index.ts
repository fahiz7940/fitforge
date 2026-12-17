import type { Types } from 'mongoose';
import { env } from '../config/env';
import { AIUsage } from '../modules/coach/model';
import { dayKey } from '../utils/dates';
import { AnthropicProvider } from './anthropic';
import type { AIProvider } from './provider';

let provider: AIProvider | null | undefined;

/** Returns the configured provider, or null when no API key is set (callers fall back to the rules engine). */
export function getAI(): AIProvider | null {
  if (provider !== undefined) return provider;
  provider = env.aiEnabled ? new AnthropicProvider() : null;
  return provider;
}

/** Consumes one unit of the user's daily AI quota. Returns false when exhausted. */
export async function takeAIQuota(userId: Types.ObjectId): Promise<boolean> {
  const doc = await AIUsage.findOneAndUpdate({ userId, day: dayKey() }, { $inc: { count: 1 } }, { upsert: true, new: true });
  return doc.count <= env.AI_DAILY_LIMIT;
}

export type { AIProvider };
