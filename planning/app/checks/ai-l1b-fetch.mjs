// check: oneoff owner=ai-l1b-fetch retire-after=never
// AI-L1b: downloads the pinned llama.cpp zips / GGUF with the production downloader (retries, hash check against the
// manifest pin) into %TEMP%\mm-l1b\models and lists the zip contents. Usage: node ai-l1b-fetch.mjs [vulkan|cpu|qwen3]
import '../../../test/ts-hooks.mjs'
import os from 'node:os'
import path from 'node:path'
import { mkdir, readFile, stat } from 'node:fs/promises'

const { downloadModelFile } = await import('../../../src/main/models/download.ts')
const { MODELS } = await import('../../../src/shared/models.ts')
const root = path.join(os.tmpdir(), 'mm-l1b', 'models')
await mkdir(root, { recursive: true })

for (const e of MODELS.filter((m) => m.role === 'llm' || m.role === 'llm-runtime')) {
  if (process.argv[2] && !e.id.includes(process.argv[2])) continue
  const dir = path.join(root, e.id)
  for (const f of e.files) {
    let last = 0
    const t = Date.now()
    try {
      await downloadModelFile(e.id, {
        dir, file: f, role: e.role,
        onRetry: (a, max, err) => console.log(e.id, 'damaged in transit, retrying', a, '/', max, err.message),
        onProgress: (d, tot) => { if (Date.now() - last > 15000) { last = Date.now(); console.log(e.id, Math.round(d / 1e6), '/', Math.round(tot / 1e6), 'MB') } }
      })
      console.log('OK', e.id, (await stat(path.join(dir, f.name))).size, Math.round((Date.now() - t) / 1000) + 's')
    } catch (err) {
      console.log('FAIL', e.id, err.code, err.message)
    }
  }
  if (e.role === 'llm-runtime') {
    try {
      const buf = await readFile(path.join(dir, e.files[0].name))
      let eocd = buf.length - 22
      while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--
      const n = buf.readUInt16LE(eocd + 10)
      let p = buf.readUInt32LE(eocd + 16)
      const list = []
      for (let i = 0; i < n; i++) {
        const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32)
        list.push(`${buf.toString('utf8', p + 46, p + 46 + nl)} ${buf.readUInt32LE(p + 24)}`)
        p += 46 + nl + xl + cl
      }
      console.log('ZIP', e.id, JSON.stringify(list))
    } catch (err) {
      console.log('ZIP list failed', e.id, err.message)
    }
  }
}
