import crypto from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import type { ZodType } from 'zod';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { AICache } from '../modules/coach/model';
import type { AIProvider } from './provider';

/** Pulls the first JSON object out of a model reply (handles ```json fences or stray prose). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('No JSON object in response');
  return JSON.parse(raw.slice(start, end + 1));
}

export class AnthropicProvider implements AIProvider {
  readonly name = 'anthropic';
  private client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });

  async generateJSON<T>(opts: { system: string; prompt: string; schema: ZodType<T>; model?: 'plan' | 'fast'; maxTokens?: number }): Promise<T> {
    const model = opts.model === 'fast' ? env.AI_MODEL_FAST : env.AI_MODEL_PLAN;
    const key = crypto.createHash('sha256').update(`${model}\n${opts.system}\n${opts.prompt}`).digest('hex');
    const cached = await AICache.findOne({ key }).lean();
    if (cached) {
      const ok = opts.schema.safeParse(cached.value);
      if (ok.success) return ok.data;
    }

    const messages: { role: 'user' | 'assistant'; content: string }[] = [{ role: 'user', content: opts.prompt }];
    let lastError = '';
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await this.client.messages.create({
        model,
        max_tokens: opts.maxTokens ?? 4096,
        system: `${opts.system}\n\nRespond with ONE valid JSON object only. No markdown, no commentary.`,
        messages,
      });
      const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
      try {
        const parsed = opts.schema.safeParse(extractJson(text));
        if (parsed.success) {
          await AICache.updateOne(
            { key },
            { value: parsed.data, expiresAt: new Date(Date.now() + 7 * 86400_000) },
            { upsert: true },
          );
          return parsed.data;
        }
        lastError = JSON.stringify(parsed.error.flatten().fieldErrors).slice(0, 1500);
      } catch (err) {
        lastError = (err as Error).message;
      }
      logger.warn({ attempt, lastError }, 'AI output failed validation, retrying');
      messages.push({ role: 'assistant', content: text.slice(0, 8000) });
      messages.push({ role: 'user', content: `That JSON was invalid: ${lastError}. Return the corrected JSON object only.` });
    }
    throw new Error(`AI output invalid after retries: ${lastError}`);
  }

  async chat(opts: { system: string; messages: { role: 'user' | 'assistant'; content: string }[]; maxTokens?: number }): Promise<string> {
    const res = await this.client.messages.create({
      model: env.AI_MODEL_FAST,
      max_tokens: opts.maxTokens ?? 800,
      system: opts.system,
      messages: opts.messages,
    });
    return res.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim();
  }
}
