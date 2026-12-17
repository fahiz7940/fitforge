import type { ZodType } from 'zod';

/** Provider-agnostic AI contract. Implementations must only run server-side. */
export interface AIProvider {
  readonly name: string;
  /** Ask for JSON matching `schema`. Implementations validate and retry; throw if output never validates. */
  generateJSON<T>(opts: { system: string; prompt: string; schema: ZodType<T>; model?: 'plan' | 'fast'; maxTokens?: number }): Promise<T>;
  /** Free-form chat completion. */
  chat(opts: { system: string; messages: { role: 'user' | 'assistant'; content: string }[]; maxTokens?: number }): Promise<string>;
}
