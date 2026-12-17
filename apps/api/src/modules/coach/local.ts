import { existsSync } from 'node:fs';
import path from 'node:path';
import { env } from '../../config/env';

const folder = path.resolve(env.DATA_DIR, '..', '.cache', 'coach');
export const localEnabled = !env.isTest && existsSync(path.join(folder, 'onnx/model_q4.onnx'));

async function loadModel() {
  const { pipeline } = await import('@huggingface/transformers');
  return pipeline('text-generation', folder.replaceAll('\\', '/'), {
    dtype: 'q4', local_files_only: true, session_options: { intraOpNumThreads: 3 },
  });
}
let model: ReturnType<typeof loadModel> | undefined;
let busy = false;
const topics = ['workout', 'protein', 'calories', 'water', 'streak', 'swap', 'recent', 'challenge', 'other'];

// Only select a topic. All numbers and exercises come from the athlete's own data.
export async function detectTopic(message: string) {
  if (!localEnabled || busy) return null;
  busy = true;
  try {
    model ??= loadModel();
    const generate = await model;
    const result = await generate([
      { role: 'system', content: 'Classify the question. Output just one label: workout (today’s training), protein, calories (diet and macros), water (hydration), streak (motivation), swap (exercise replacement), recent (past sessions), challenge (daily competition), other.' },
      { role: 'user', content: message.slice(0, 350) },
    ], { max_new_tokens: 5, do_sample: false });
    const first = result[0] as unknown as { generated_text: { content: string }[] };
    const topic = first.generated_text.at(-1)?.content.trim().toLowerCase().match(/[a-z]+/)?.[0];
    return topic && topics.includes(topic) && topic !== 'other' ? topic : null;
  } finally {
    busy = false;
  }
}

