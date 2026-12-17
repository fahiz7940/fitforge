// Run with node apps/api/install-coach.mjs from the project root.
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, rm } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
const files = {
  "config.json": "777e01f0fbb3346eb229cb6fb278ed6533c1e4dcb9ebf4bed0f6e94ef17fa1b5",
  "generation_config.json": "f7e7ce458658b2d40d9eb213b91b77a8bf698845ab89360976722d7ac46928a3",
  "tokenizer_config.json": "6a14243f0ae04884e597b3f032c05e15de9f417318fdcac24ab4e2680e691430",
  "tokenizer.json": "a8506e7111b80c6d8635951a02eab0f4e1a8e4e5772da83846579e97b16f61bf",
  "onnx/model_q4.onnx": "09235a3b1c135cd04ef570e5053b5c079e028078a2cc5f76ba6a251e91bf3296"
};
const root = new URL('../../.cache/coach/', import.meta.url);
await mkdir(new URL('onnx/', root), { recursive: true });
for (const [name, hash] of Object.entries(files)) {
  const file = new URL(name, root);
  const tmp = new URL(name + '.part-' + process.pid, root);
  try {
    const response = await fetch('https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/resolve/main/' + name);
    if (!response.ok) throw Error('Download failed for ' + name);
    await pipeline(response.body, createWriteStream(tmp, { flags: 'wx' }));
    if (createHash('sha256').update(await readFile(tmp)).digest('hex') !== hash) throw Error('Unexpected file checksum for ' + name);
    await rename(tmp, file);
  } finally {
    await rm(tmp, { force: true });
  }
}
console.log('Local coach model installed. Restart the API.');
