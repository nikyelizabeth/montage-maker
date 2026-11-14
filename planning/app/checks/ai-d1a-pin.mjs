// check: oneoff owner=ai-d1a-pin retire-after=never
// AI-D1a real-CDN check: pins one small file (a few KB) from Hugging Face through the production downloader,
// proving redirect handling (huggingface.co -> *.hf.co / cas-bridge) and the x-linked-etag cross-check.
// Run: node planning/app/checks/ai-d1a-pin.mjs   (uses a temp models folder; writes planning/app/pins/ai-d1a-probe.json)
import '../../../test/ts-hooks.mjs'
import os from 'node:os'
import path from 'node:path'
import { mkdtemp, rm } from 'node:fs/promises'

const { downloadModelFile, writePin, verifyModelFile } = await import('../../../src/main/models/download.ts')

// A tiny LFS file from a small test repo: LFS files redirect to the CDN (what the real models do) and carry x-linked-etag.
let file, small, repo
for (const r of ['hf-internal-testing/tiny-random-bert', 'hf-internal-testing/tiny-random-clip', 'sshleifer/tiny-gpt2', 'hf-internal-testing/tiny-random-gpt2']) {
  const res = await fetch(`https://huggingface.co/api/models/${r}`)
  if (!res.ok) continue
  const commit = (await res.json()).sha
  if (!/^[0-9a-f]{40}$/.test(commit)) continue
  const tree = await (await fetch(`https://huggingface.co/api/models/${r}/tree/${commit}?recursive=true`)).json()
  const s = tree.filter((x) => x.lfs && x.size < 20e6).sort((a, b) => a.size - b.size)[0]
  if (!s) continue
  repo = r
  small = s
  file = { name: path.basename(s.path).replace(/[^A-Za-z0-9._-]/g, '_'), url: `https://huggingface.co/${r}/resolve/${commit}/${s.path}`, size: 0, sha256: '' }
  break
}
if (!file) throw new Error('no small LFS probe file found')
console.log('probe', repo, small.path, small.size, 'api oid', small.lfs.oid)

const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-d1a-'))
try {
  const rec = await downloadModelFile('ai-d1a-probe', { dir, file, pinMode: true })
  const ok = await verifyModelFile(dir, { ...file, size: rec.size, sha256: rec.sha256 })
  const out = await writePin(path.resolve('planning/app/pins'), 'ai-d1a-probe', [rec])
  console.log(JSON.stringify({ rec, reverified: ok, out }, null, 2))
  if (!ok) process.exitCode = 1
} finally {
  await rm(dir, { recursive: true, force: true })
}
