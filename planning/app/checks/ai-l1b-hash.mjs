// check: oneoff owner=ai-l1b-hash retire-after=never
// AI-L1b diagnostic: hash the GGUF with plain fetch (no app code) to tell network corruption from a downloader bug.
import { createHash } from 'node:crypto'
const url = 'https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/a06e946bb6b655725eafa393f4a9745d460374c9/Qwen3-4B-Instruct-2507-Q4_K_M.gguf'
const res = await fetch(url)
const h = createHash('sha256')
let n = 0
for await (const c of res.body) { h.update(c); n += c.length }
console.log('plain fetch', res.status, n, h.digest('hex'), 'expected 3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597')
