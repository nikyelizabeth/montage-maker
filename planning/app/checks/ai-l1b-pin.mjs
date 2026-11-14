// check: oneoff owner=ai-l1b-pin retire-after=never
// AI-L1b pin run: downloads the llama.cpp Windows zips (GitHub release tag) and the Qwen3 GGUF (Hugging Face, commit-pinned)
// with the production downloader in pin mode, writes planning/app/pins/ai-l1b-*.json and lists the zip contents.
// Files stay in %TEMP%\mm-l1b\models for the measurement script (ai-l1b-measure.mjs).
// Run: node planning/app/checks/ai-l1b-pin.mjs
import '../../../test/ts-hooks.mjs'
import os from 'node:os'
import path from 'node:path'
import { mkdir, readFile, stat } from 'node:fs/promises'

const { downloadModelFile, writePin } = await import('../../../src/main/models/download.ts')
const { MODELS, LLAMA_RUNTIME_IDS, LLM_MODEL_ID } = await import('../../../src/shared/models.ts')

const root = path.join(os.tmpdir(), 'mm-l1b', 'models')
await mkdir(root, { recursive: true })
const pins = path.resolve('planning/app/pins')

// Commit of the Qwen GGUF repo.
const api = await fetch('https://huggingface.co/api/models/unsloth/Qwen3-4B-Instruct-2507-GGUF')
if (!api.ok) throw new Error('HF API ' + api.status)
const commit = (await api.json()).sha
if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('bad commit')
console.log('model commit', commit)

const out = { commit, entries: {} }
for (const id of [LLAMA_RUNTIME_IDS.vulkan, LLAMA_RUNTIME_IDS.cpu, LLM_MODEL_ID]) {
  if (process.argv[2] && !id.includes(process.argv[2])) continue
  const e = MODELS.find((m) => m.id === id)
  const recs = []
  for (const f of e.files) {
    const file = id === LLM_MODEL_ID ? { ...f, url: f.url.replace('Qwen/Qwen3-4B-Instruct-2507-GGUF', 'unsloth/Qwen3-4B-Instruct-2507-GGUF').replace('/resolve/main/', `/resolve/${commit}/`) } : f
    let last = 0
    const t = Date.now()
    const rec = await downloadModelFile(id, {
      dir: path.join(root, id), file, pinMode: true, role: e.role,
      onProgress: (d, tot) => { if (Date.now() - last > 15000) { last = Date.now(); console.log(id, Math.round(d / 1e6), '/', Math.round(tot / 1e6), 'MB') } }
    })
    recs.push(rec)
    console.log('done', id, rec.size, rec.sha256, Math.round((Date.now() - t) / 1000) + 's')
  }
  out.entries[id] = recs
  out[id + '.pin'] = await writePin(pins, 'ai-l1b-' + id.replace(/[^a-z0-9.-]/g, '-').slice(0, 50), recs)
}

// List the zips with a tiny central-directory reader (names + sizes only).
for (const v of ['vulkan', 'cpu']) {
  const id = LLAMA_RUNTIME_IDS[v]
  const e = MODELS.find((m) => m.id === id)
  const buf = await readFile(path.join(root, id, e.files[0].name))
  let eocd = buf.length - 22
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--
  const n = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  const list = []
  for (let i = 0; i < n; i++) {
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32)
    list.push(`${buf.toString('utf8', p + 46, p + 46 + nl)} ${buf.readUInt32LE(p + 24)} method${buf.readUInt16LE(p + 10)}`)
    p += 46 + nl + xl + cl
  }
  out['zip-' + v] = list
}
console.log(JSON.stringify(out, null, 2))
