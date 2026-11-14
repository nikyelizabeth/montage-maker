// check: oneoff owner=ai-e1-measure retire-after=never
// AI-E1 measurement (plain node; utilityProcess is Electron-only, so the SAME worker.ts runs as a node child process
// with structured-clone IPC; the code path is identical, only the process host differs).
// 1. Downloads the pinned ort-web runtime and CLIP files with the production downloader (hash verified against models.ts).
// 2. Asserts known CLIP token ids with the real vocabulary.
// 3. Starts EmbedService, measures cold start, items/s (worker only, and end-to-end with sharp), peak RSS,
//    colour-labelled Recall@10 on planning/spikes/tm (10 photos + 90 of many/), kill-then-await behaviour, idle exit.
// Run: node planning/app/checks/ai-e1-measure.mjs   (temp models folder, removed at the end)
import '../../../test/ts-hooks.mjs'
import { fork } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import sharp from 'sharp'

const { downloadModel } = await import('../../../src/main/models/download.ts')
const { MODELS, CLIP_MODEL_ID, ORT_RUNTIME_ID } = await import('../../../src/shared/models.ts')
const { EmbedService } = await import('../../../src/main/index/embedService.ts')
const { ClipTokenizer } = await import('../../../src/main/index/clipTokenizer.ts')
const { preprocessImage } = await import('../../../src/main/index/clipImage.ts')

const hooks = path.resolve('test/ts-hooks.mjs')
const workerFile = path.resolve('src/main/index/worker.ts')
const root = await mkdtemp(path.join(os.tmpdir(), 'mm-e1-'))
const out = { cpus: os.cpus().length }
const ms = (t) => Math.round(performance.now() - t)

function forkWorker() {
  const child = fork(workerFile, [], { execArgv: ['--import', pathToUrl(hooks)], serialization: 'advanced', stdio: ['ignore', 'inherit', 'inherit', 'ipc'] })
  return { postMessage: (m) => child.send(m), on: (ev, cb) => child.on(ev === 'message' ? 'message' : 'exit', cb), kill: () => child.kill() }
}
function pathToUrl(p) { return new URL('file:///' + p.replace(/\\/g, '/')).href }

try {
  let t = performance.now()
  for (const id of [ORT_RUNTIME_ID, CLIP_MODEL_ID]) await downloadModel(root, MODELS.find((m) => m.id === id))
  out.downloadMs = ms(t)

  const dec = (f) => readFile(path.join(root, CLIP_MODEL_ID, f), 'utf8')
  const tok = ClipTokenizer.fromFiles(await dec('vocab.json'), await dec('merges.txt'))
  const ids1 = tok.encode('a photo')
  const ids2 = tok.encode('a photo of a cat')
  out.tokenIds = { 'a photo': ids1, 'a photo of a cat': ids2 }
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])
  out.tokenizerOk = same(ids1, [49406, 320, 1125, 49407]) && same(ids2, [49406, 320, 1125, 539, 320, 2368, 49407])

  const events = []
  const svc = new EmbedService({ root, fork: forkWorker, onEvent: (k) => events.push(k) })
  t = performance.now()
  await svc.ready()
  out.coldStartMs = ms(t)
  out.rssAfterInitMb = svc.peakRssMb

  // Items
  const tm = path.resolve('planning/spikes/tm')
  const files = [
    ...(await readdir(path.join(tm, 'images'))).sort().map((n) => path.join(tm, 'images', n)),
    ...(await readdir(path.join(tm, 'many'))).sort().slice(0, 90).map((n) => path.join(tm, 'many', n))
  ]
  const bytes = await Promise.all(files.map((f) => readFile(f)))
  t = performance.now()
  const pixels = []
  for (const b of bytes) pixels.push(await preprocessImage(b))
  out.preprocessMsPerItem = Number((ms(t) / bytes.length).toFixed(1))
  t = performance.now()
  const vecs = []
  for (const p of pixels) vecs.push(await svc.embedPixels(p))
  const workerMs = ms(t)
  out.items = vecs.length
  out.itemsPerSecWorker = Number((vecs.length / (workerMs / 1000)).toFixed(2))
  out.itemsPerSecEndToEnd = Number((vecs.length / ((workerMs + out.preprocessMsPerItem * vecs.length) / 1000)).toFixed(2))
  out.peakRssMb = svc.peakRssMb

  // Colour-labelled recall: ground truth from each image's mean RGB (the media are synthetic colour images).
  const stats = await Promise.all(bytes.map(async (b) => (await sharp(b).removeAlpha().stats()).channels.map((c) => c.mean)))
  const label = {
    'a red image': ([r, g, b]) => r > 1.5 * Math.max(g, b) && r > 90,
    'a green image': ([r, g, b]) => g > 1.3 * Math.max(r, b) && g > 90,
    'a blue image': ([r, g, b]) => b > 1.3 * Math.max(r, g) && b > 90,
    'a dark image': ([r, g, b]) => Math.max(r, g, b) < 70,
    'a bright white image': ([r, g, b]) => Math.min(r, g, b) > 200
  }
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
  out.queries = {}
  const recalls = []
  for (const [q, f] of Object.entries(label)) {
    const rel = new Set(stats.map((s, i) => (f(s) ? i : -1)).filter((i) => i >= 0))
    if (rel.size < 3) { out.queries[q] = { relevant: rel.size, skipped: true }; continue }
    const qv = await svc.embedText(q)
    const top = vecs.map((v, i) => [dot(v, qv), i]).sort((a, b) => b[0] - a[0]).slice(0, 10).map((x) => x[1])
    const hit = top.filter((i) => rel.has(i)).length
    const r = hit / Math.min(10, rel.size)
    recalls.push(r)
    out.queries[q] = { relevant: rel.size, hitsInTop10: hit, recallAt10: Number(r.toFixed(2)) }
  }
  out.meanRecallAt10 = recalls.length ? Number((recalls.reduce((a, b) => a + b, 0) / recalls.length).toFixed(2)) : null

  // kill-then-await: the removal callback must run after the process has really exited.
  const order = []
  const before = events.length
  await svc.stopThen(() => order.push('after-exit'))
  out.stopThen = { order, events: events.slice(before) }

  // restart, then idle exit by the worker itself is covered by the unit timer (60 s); measure restart cost only.
  t = performance.now()
  await svc.embedText('a photo')
  out.restartMs = ms(t)
  await svc.stop()
  out.events = events
  out.ok = out.tokenizerOk && vecs.length === files.length
} catch (e) {
  out.error = String(e?.stack ?? e)
  process.exitCode = 1
} finally {
  await rm(root, { recursive: true, force: true })
}
console.log(JSON.stringify(out, null, 2))
