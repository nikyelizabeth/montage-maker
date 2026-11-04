import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { ClipTokenizer, CLIP_BOS, CLIP_EOS } from '../src/main/index/clipTokenizer'
import { CLIP_MEAN, CLIP_STD, normaliseRgb } from '../src/main/index/clipImage'
import { CLIP_DIM, ClipEngine, EmbedError, l2normalise, verifyClipBytes, type ClipBytes, type WorkerReply, type WorkerRequest } from '../src/main/index/embedCore'
import { EmbedService, EmbedServiceError, readClipBytes, type WorkerHandle } from '../src/main/index/embedService'
import { CLIP_MODEL_ID, MODELS, validateManifest, type ModelEntry } from '../src/shared/models'
import type { OrtModule } from '../src/main/index/ortRuntime'

const sha = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex')

// ---- tokenizer ----
const miniVocab = { 'h': 1, 'i</w>': 2, 'hi</w>': 3, '!</w>': 4, 'a</w>': 5, '<|startoftext|>': CLIP_BOS, '<|endoftext|>': CLIP_EOS }
const miniMerges = ['h i</w>']

test('tokenizer: merges, lower-casing, punctuation, BOS/EOS', () => {
  const t = new ClipTokenizer(miniVocab, miniMerges)
  assert.deepEqual(t.encode('hi'), [CLIP_BOS, 3, CLIP_EOS])
  assert.deepEqual(t.encode('  HI!  '), [CLIP_BOS, 3, 4, CLIP_EOS])
  assert.deepEqual(t.encode(''), [CLIP_BOS, CLIP_EOS])
  assert.deepEqual(t.encode('a hi'), [CLIP_BOS, 5, 3, CLIP_EOS])
})

test('tokenizer: long text is cut to 77 with EOS last; fromFiles skips the version header', () => {
  const t = ClipTokenizer.fromFiles(JSON.stringify(miniVocab), '#version: 0.2\nh i</w>\n')
  const ids = t.encode('a '.repeat(200))
  assert.equal(ids.length, 77)
  assert.equal(ids[0], CLIP_BOS)
  assert.equal(ids[76], CLIP_EOS)
  assert.deepEqual(t.encode('hi'), [CLIP_BOS, 3, CLIP_EOS])
})

// The real vocabulary is not in the repo; the measurement script (planning/app/checks/ai-e1-measure.mjs) asserts the same ids.
const realDir = process.env['MM_CLIP_DIR']
test('tokenizer: known CLIP ids with the real vocabulary (when MM_CLIP_DIR points at the model folder)', { skip: !realDir || !existsSync(path.join(realDir, 'vocab.json')) }, () => {
  const t = ClipTokenizer.fromFiles(readFileSync(path.join(realDir!, 'vocab.json'), 'utf8'), readFileSync(path.join(realDir!, 'merges.txt'), 'utf8'))
  assert.deepEqual(t.encode('a photo'), [49406, 320, 1125, 49407])
  assert.deepEqual(t.encode('a photo of a cat'), [49406, 320, 1125, 539, 320, 2368, 49407])
})

// ---- image tensor ----
test('normaliseRgb: planar, mean/std, size checked', () => {
  const size = 2
  const rgb = new Uint8Array(size * size * 3)
  for (let i = 0; i < size * size; i++) rgb.set([255, 0, 128], i * 3)
  const out = normaliseRgb(rgb, size)
  assert.equal(out.length, 12)
  assert.ok(Math.abs(out[0] - (1 - CLIP_MEAN[0]) / CLIP_STD[0]) < 1e-6)
  assert.ok(Math.abs(out[4] - (0 - CLIP_MEAN[1]) / CLIP_STD[1]) < 1e-6)
  assert.ok(Math.abs(out[8] - (128 / 255 - CLIP_MEAN[2]) / CLIP_STD[2]) < 1e-6)
  assert.throws(() => normaliseRgb(new Uint8Array(5), size), RangeError)
})

test('l2normalise gives unit length and survives zeros', () => {
  const v = l2normalise(Float32Array.from([3, 4]))
  assert.ok(Math.abs(Math.hypot(v[0], v[1]) - 1) < 1e-6)
  assert.deepEqual([...l2normalise(new Float32Array(3))], [0, 0, 0])
})

// ---- engine with a fake runtime ----
const bytes = (): ClipBytes => ({
  vision: Buffer.from('vision-model'),
  text: Buffer.from('text-model'),
  vocab: Buffer.from(JSON.stringify(miniVocab)),
  merges: Buffer.from('#version: 0.2\nh i</w>\n')
})
const entryFor = (b: ClipBytes, over: Partial<ModelEntry> = {}): ModelEntry => ({
  id: 'clip-test', role: 'embed', licence: 'MIT', licenceUrl: 'https://example.com/l', revision: 'r',
  files: [
    ['vision_model_quantized.onnx', b.vision], ['text_model_quantized.onnx', b.text], ['vocab.json', b.vocab], ['merges.txt', b.merges]
  ].map(([name, data]) => ({ name: name as string, url: 'https://huggingface.co/x/y/resolve/' + '0'.repeat(40) + '/' + name, size: (data as Uint8Array).length, sha256: sha(data as Uint8Array) })),
  ...over
})

class FakeTensor {
  type: string
  data: ArrayLike<number | bigint>
  dims: number[]
  constructor(type: string, data: ArrayLike<number | bigint>, dims: number[]) {
    this.type = type
    this.data = data
    this.dims = dims
  }
}
function fakeOrt(log: { text: bigint[][] } = { text: [] }): OrtModule {
  const vec = (): { data: Float32Array } => ({ data: Float32Array.from({ length: CLIP_DIM }, (_, i) => (i === 0 ? 3 : i === 1 ? 4 : 0)) })
  const ort = {
    env: { wasm: {} },
    Tensor: FakeTensor,
    InferenceSession: {
      create: async (model: Uint8Array) =>
        Buffer.from(model).toString() === 'vision-model'
          ? { inputNames: ['pixel_values'], outputNames: ['image_embeds'], run: async () => ({ image_embeds: vec() }) }
          : {
              inputNames: ['input_ids', 'attention_mask'],
              outputNames: ['last_hidden_state', 'text_embeds'],
              run: async (feeds: Record<string, FakeTensor>) => {
                log.text.push([...(feeds['input_ids'].data as BigInt64Array)], [...(feeds['attention_mask'].data as BigInt64Array)])
                return { last_hidden_state: { data: new Float32Array(3) }, text_embeds: vec() }
              }
            }
    }
  }
  return ort as unknown as OrtModule
}

test('verifyClipBytes: pinned bytes pass; altered, missing or unpinned files are refused', () => {
  const b = bytes()
  const e = entryFor(b)
  verifyClipBytes(e, b)
  assert.throws(() => verifyClipBytes(e, { ...b, text: Buffer.from('text-modeL') }), (x: unknown) => x instanceof EmbedError && x.code === 'hash')
  assert.throws(() => verifyClipBytes(e, { ...b, vocab: Buffer.alloc(0) }), EmbedError)
  const unpinned = entryFor(b, { files: e.files.map((f, i) => (i === 0 ? { ...f, sha256: '' } : f)) })
  assert.throws(() => verifyClipBytes(unpinned, b), EmbedError)
})

test('engine: image and text give unit vectors; text input is padded with EOS and masked', async () => {
  const b = bytes()
  const log = { text: [] as bigint[][] }
  const eng = await ClipEngine.create(fakeOrt(log), entryFor(b), b)
  const img = await eng.embedImage(new Float32Array(3 * 224 * 224))
  assert.equal(img.length, CLIP_DIM)
  assert.ok(Math.abs(img[0] - 0.6) < 1e-6 && Math.abs(img[1] - 0.8) < 1e-6)
  const txt = await eng.embedText('hi')
  assert.equal(txt.length, CLIP_DIM)
  const [ids, mask] = log.text
  assert.deepEqual(ids.slice(0, 4), [BigInt(CLIP_BOS), 3n, BigInt(CLIP_EOS), BigInt(CLIP_EOS)])
  assert.equal(ids.length, 77)
  assert.deepEqual(mask.slice(0, 4), [1n, 1n, 1n, 0n])
  await assert.rejects(eng.embedImage(new Float32Array(10)), (x: unknown) => x instanceof EmbedError && x.code === 'shape')
})

test('engine: refuses altered model bytes before opening any session', async () => {
  const b = bytes()
  let opened = 0
  const ort = fakeOrt()
  const create = ort.InferenceSession.create
  ort.InferenceSession.create = async (m, o) => (opened++, create(m, o))
  await assert.rejects(ClipEngine.create(ort, entryFor(b), { ...b, vision: Buffer.from('evil') }), EmbedError)
  assert.equal(opened, 0)
})

// ---- manifest ----
test('shipped manifest: CLIP entry is valid, pinned and lists the four files the engine needs', () => {
  assert.deepEqual(validateManifest(MODELS), [])
  const e = MODELS.find((m) => m.id === CLIP_MODEL_ID)!
  assert.equal(e.role, 'embed')
  assert.deepEqual(e.files.map((f) => f.name).sort(), ['merges.txt', 'text_model_quantized.onnx', 'vision_model_quantized.onnx', 'vocab.json'])
  assert.ok(e.files.every((f) => /^[0-9a-f]{64}$/.test(f.sha256) && f.size > 0))
  assert.ok(e.files.every((f) => /\/resolve\/[0-9a-f]{40}\//.test(f.url)))
})

// ---- service with a fake worker ----
class FakeWorker implements WorkerHandle {
  msgs: WorkerRequest[] = []
  killed = 0
  private onMsg: (m: WorkerReply) => void = () => {}
  private onExit: (c: number | null) => void = () => {}
  readonly opts: { exitDelayMs?: number; silent?: boolean; failInit?: boolean; holdInit?: boolean }
  private heldInit: (() => void) | null = null
  constructor(opts: { exitDelayMs?: number; silent?: boolean; failInit?: boolean; holdInit?: boolean } = {}) {
    this.opts = opts
  }
  /** With `holdInit`: answers the held `init` request now. */
  releaseInit(): void {
    this.heldInit?.()
    this.heldInit = null
  }
  postMessage(m: WorkerRequest): void {
    this.msgs.push(m)
    if (this.opts.silent) return
    const base = { id: m.id, rssMb: 120 + this.msgs.length }
    if (m.op === 'init' && this.opts.holdInit) {
      this.heldInit = () => this.onMsg({ ...base, ok: true, ms: 1 })
      return
    }
    if (m.op === 'init' && this.opts.failInit) return queueMicrotask(() => this.onMsg({ ...base, ok: false, error: 'boom' }))
    queueMicrotask(() => this.onMsg({ ...base, ok: true, ms: 1, ...(m.op === 'image' || m.op === 'text' ? { vector: Float32Array.from([1, 0]) } : {}) }))
  }
  on(event: 'message' | 'exit', cb: ((m: WorkerReply) => void) & ((c: number | null) => void)): void {
    if (event === 'message') this.onMsg = cb
    else this.onExit = cb
  }
  kill(): boolean {
    this.killed++
    setTimeout(() => this.onExit(null), this.opts.exitDelayMs ?? 0)
    return true
  }
  exitNow(): void {
    this.onExit(0)
  }
}

async function installed(b: ClipBytes): Promise<{ root: string; entry: ModelEntry; done: () => Promise<void> }> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-clip-'))
  const entry = entryFor(b)
  await mkdir(path.join(root, entry.id))
  for (const f of entry.files) {
    const data = f.name.startsWith('vision') ? b.vision : f.name.startsWith('text') ? b.text : f.name === 'vocab.json' ? b.vocab : b.merges
    await writeFile(path.join(root, entry.id, f.name), data)
  }
  return { root, entry, done: () => rm(root, { recursive: true, force: true }) }
}

test('service: starts once for concurrent calls, hands over verified bytes, embeds, logs start/kill', async () => {
  const b = bytes()
  const s = await installed(b)
  try {
    const forks: FakeWorker[] = []
    const events: string[] = []
    const svc = new EmbedService({ root: s.root, entry: s.entry, fork: () => (forks.push(new FakeWorker()), forks[forks.length - 1]), onEvent: (k) => events.push(k) })
    const [a, c] = await Promise.all([svc.embedText('x'), svc.embedText('y')])
    assert.equal(forks.length, 1)
    assert.deepEqual([...a], [1, 0])
    assert.deepEqual([...c], [1, 0])
    const init = forks[0].msgs[0]
    assert.equal(init.op, 'init')
    assert.equal(Buffer.from((init as Extract<WorkerRequest, { op: 'init' }>).files.vision).toString(), 'vision-model')
    assert.equal(svc.running, true)
    assert.ok(svc.peakRssMb >= 120)
    await svc.stop()
    assert.equal(svc.running, false)
    assert.deepEqual(events, ['index-worker-start', 'index-worker-kill'])
    // idle exit by the worker itself: the next call starts a new one
    await svc.embedText('z')
    forks[1].exitNow()
    assert.equal(svc.running, false)
    await svc.embedText('again')
    assert.equal(forks.length, 3)
    await svc.stop()
  } finally {
    await s.done()
  }
})

test('service: a caller arriving while the model is still loading waits; no request reaches a worker without a model', async () => {
  const b = bytes()
  const s = await installed(b)
  try {
    const w = new FakeWorker({ holdInit: true })
    const svc = new EmbedService({ root: s.root, entry: s.entry, fork: () => w })
    const first = svc.embedText('a')
    // Wait until the worker is forked and `init` is sent, then a second caller arrives.
    for (let i = 0; i < 50 && w.msgs.length === 0; i++) await new Promise((r) => setTimeout(r, 5))
    assert.equal(w.msgs.length, 1)
    const second = svc.embedText('b')
    await new Promise((r) => setTimeout(r, 30))
    assert.deepEqual(w.msgs.map((m) => m.op), ['init'])
    w.releaseInit()
    await Promise.all([first, second])
    assert.deepEqual(w.msgs.map((m) => m.op), ['init', 'text', 'text'])
    await svc.stop()
  } finally {
    await s.done()
  }
})

test('service: a stop while the start is still waiting forks nothing', async () => {
  const b = bytes()
  const s = await installed(b)
  try {
    let forked = 0
    const svc = new EmbedService({ root: s.root, entry: s.entry, fork: () => (forked++, new FakeWorker()) })
    const p = svc.embedText('a')
    await svc.stop()
    await assert.rejects(p)
    assert.equal(forked, 0)
  } finally {
    await s.done()
  }
})

test('service: stopThen runs the removal only after the process exit; pending requests fail with stopped', async () => {
  const b = bytes()
  const s = await installed(b)
  try {
    const order: string[] = []
    const w = new FakeWorker({ exitDelayMs: 40 })
    const svc = new EmbedService({ root: s.root, entry: s.entry, fork: () => w, onEvent: (k) => order.push(k) })
    await svc.embedText('x')
    const result = await svc.stopThen(() => (order.push('remove-staging'), 'done'))
    assert.equal(result, 'done')
    assert.deepEqual(order, ['index-worker-start', 'index-worker-kill', 'remove-staging'])
    assert.equal(w.killed, 1)
  } finally {
    await s.done()
  }
})

test('service: a request in flight when stop is called is rejected with stopped', async () => {
  const b = bytes()
  const s = await installed(b)
  try {
    let n = 0
    const svc = new EmbedService({
      root: s.root, entry: s.entry,
      fork: () => new FakeWorker({ silent: false }),
      requestTimeoutMs: 5000
    })
    await svc.embedText('warm')
    const w = (svc as unknown as { worker: FakeWorker }).worker
    // make the next request hang
    ;(w as unknown as { opts: { silent: boolean } }).opts.silent = true
    const p = svc.embedText('hang')
    n++
    await new Promise((r) => setTimeout(r, 10))
    const settled = assert.rejects(p, (e: unknown) => e instanceof EmbedServiceError && e.code === 'stopped')
    await svc.stop()
    await settled
    assert.equal(n, 1)
  } finally {
    await s.done()
  }
})

test('service: timeout kills the worker; failed init stops it; blocked and missing model never fork', async () => {
  const b = bytes()
  const s = await installed(b)
  try {
    const w = new FakeWorker()
    const svc = new EmbedService({ root: s.root, entry: s.entry, fork: () => w, requestTimeoutMs: 30 })
    await svc.embedText('warm')
    ;(w as unknown as { opts: { silent: boolean } }).opts.silent = true
    await assert.rejects(svc.embedText('slow'), (e: unknown) => e instanceof EmbedServiceError && e.code === 'timeout')
    await new Promise((r) => setTimeout(r, 20))
    assert.equal(w.killed, 1)

    const bad = new FakeWorker({ failInit: true })
    const svc2 = new EmbedService({ root: s.root, entry: s.entry, fork: () => bad })
    await assert.rejects(svc2.embedText('x'), (e: unknown) => e instanceof EmbedServiceError && e.code === 'failed')
    assert.equal(bad.killed, 1)
    assert.equal(svc2.running, false)

    let forked = 0
    const blocked = new EmbedService({ root: s.root, entry: s.entry, fork: () => (forked++, new FakeWorker()), blocked: () => true })
    await assert.rejects(blocked.embedText('x'), (e: unknown) => e instanceof EmbedServiceError && e.code === 'unavailable')
    const missing = new EmbedService({ root: path.join(s.root, 'nope'), entry: s.entry, fork: () => (forked++, new FakeWorker()) })
    await assert.rejects(missing.embedText('x'), (e: unknown) => e instanceof EmbedServiceError && e.code === 'unavailable')
    assert.equal(forked, 0)
  } finally {
    await s.done()
  }
})

test('service: a model file changed on disk is refused before the worker is created', async () => {
  const b = bytes()
  const s = await installed(b)
  try {
    await writeFile(path.join(s.root, s.entry.id, 'text_model_quantized.onnx'), Buffer.from('text-modeX'))
    let forked = 0
    const svc = new EmbedService({ root: s.root, entry: s.entry, fork: () => (forked++, new FakeWorker()) })
    await assert.rejects(svc.embedText('x'), (e: unknown) => e instanceof EmbedError && e.code === 'hash')
    await assert.rejects(readClipBytes(s.root, s.entry), EmbedError)
    assert.equal(forked, 0)
  } finally {
    await s.done()
  }
})
