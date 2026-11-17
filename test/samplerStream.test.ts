import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { SamplerStreamer, type StreamService } from '../src/main/samplerStream'
import { CHUNK_FLAG_STREAM_ANSWER, STREAM_BLOCK_FRAMES, STREAM_PROTOCOL, type AudioEvent } from '../src/shared/audioProtocol'
import type { decodeToStereo } from '../src/main/audioDecode'
import { SAMPLE_STREAM_BUDGET_CHOICES_MB, isSampleStreamBudgetMb, sampleStreamBudgetLabel } from '../src/shared/sampleStreamBudget'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-sstream-'))
const root = path.join(tmp, 'tmp', 'sampler-stream')
const src = path.join(tmp, 'source.wav')
fs.writeFileSync(src, 'not really audio')

/** Frame f of the fake decode: L = f, R = -f (every answer is checkable). */
const FRAMES = STREAM_BLOCK_FRAMES * 20 + 100
function fakeDecode(counter: { n: number }, fail?: string): typeof decodeToStereo {
  return (async function* () {
    counter.n++
    if (fail) throw new Error(fail)
    for (let off = 0; off < FRAMES; off += 10000) {
      const n = Math.min(10000, FRAMES - off)
      const s = new Float32Array(n * 2)
      for (let i = 0; i < n; i++) { s[2 * i] = off + i; s[2 * i + 1] = -(off + i) }
      yield { offsetFrames: off, frames: n, samples: s }
    }
    return FRAMES
  }) as unknown as typeof decodeToStereo
}

interface Bin { handle: number; offset: number; frames: number; flags: number; first: number }
function fakeService(protocol = STREAM_PROTOCOL) {
  const requests: Record<string, unknown>[] = []
  const bins: Bin[] = []
  const listeners: ((e: AudioEvent) => void)[] = []
  const ready: ((restarted: boolean) => void)[] = []
  const svc: StreamService = {
    status: 'ready',
    protocolVersion: protocol,
    async request(r: Record<string, unknown>) {
      requests.push(r)
      if (r['type'] === 'streamClip') return { ok: true, result: { headFrames: Math.ceil(Number(r['headFrames']) / STREAM_BLOCK_FRAMES) * STREAM_BLOCK_FRAMES } }
      return { ok: true, result: {} }
    },
    sendBinary(p: Uint8Array) {
      const v = new DataView(p.buffer, p.byteOffset, p.byteLength)
      // header: u32 handle, u32 offset, u32 frames, u32 flags (see audioStream.ts)
      bins.push({ handle: v.getUint32(0, true), offset: v.getUint32(4, true), frames: v.getUint32(8, true), flags: v.getUint32(12, true), first: v.getFloat32(16, true) })
      return true
    },
    addEventListener(fn: (e: AudioEvent) => void) { listeners.push(fn) },
    addReadyListener(fn: (restarted: boolean) => void) { ready.push(fn); return () => undefined },
  } as unknown as StreamService
  const emit = (data: Record<string, unknown>) => { for (const l of listeners) l({ type: 'event', name: 'streamNeed', data }) }
  return { svc, requests, bins, emit, ready }
}
const spec = (handle: number) => ({ handle, ref: src, input: async () => ({ path: src }), sampleRate: 48000, sourceChannels: 2, frames: FRAMES })
const settle = () => new Promise((r) => setTimeout(r, 50))

test('threshold and protocol decide what streams', () => {
  const { svc } = fakeService()
  const s = new SamplerStreamer({ service: svc, bin: 'ffmpeg', root, thresholdBytes: 1000 })
  assert.equal(s.wants(100), false)
  assert.equal(s.wants(200), true)
  const old = new SamplerStreamer({ service: fakeService(STREAM_PROTOCOL - 1).svc, bin: 'ffmpeg', root, thresholdBytes: 1000 })
  assert.equal(old.wants(10_000), false, 'an older service never streams')
})

test('decodes once into a private cache file, sends budget + head, answers asks from the file, deletes on dispose', async () => {
  const f = fakeService()
  const n = { n: 0 }
  const s = new SamplerStreamer({ service: f.svc, bin: 'ffmpeg', root, decode: fakeDecode(n), headFrames: 100, budgetBytes: () => 64 * 1024 * 1024 })
  const r = await s.load(spec(7))
  assert.deepEqual(r, { ok: true, frames: FRAMES })
  const types = f.requests.map((q) => q['type'])
  assert.deepEqual(types, ['streamBudget', 'streamClip', 'endClip'])
  assert.equal(f.requests[0]!['bytes'], 64 * 1024 * 1024)
  assert.deepEqual(f.requests[1], { type: 'streamClip', handle: 7, sampleRate: 48000, frames: FRAMES, headFrames: 100 })
  assert.equal(f.requests[2]!['frames'], STREAM_BLOCK_FRAMES, 'endClip carries the head the service rounded to')
  assert.ok(f.bins.every((b) => b.flags === 0 && b.handle === 7))
  assert.equal(f.bins.reduce((a, b) => a + b.frames, 0), STREAM_BLOCK_FRAMES)
  const files = fs.readdirSync(s.directory)
  assert.equal(files.length, 1)
  assert.equal(fs.statSync(path.join(s.directory, files[0]!)).size, FRAMES * 8)

  f.bins.length = 0
  f.emit({ handle: 7, frame: STREAM_BLOCK_FRAMES * 5, frames: STREAM_BLOCK_FRAMES })
  f.emit({ handle: 7, frame: STREAM_BLOCK_FRAMES * 20, frames: STREAM_BLOCK_FRAMES }) // last, partial block: zero-padded
  f.emit({ handle: 99, frame: 0, frames: STREAM_BLOCK_FRAMES }) // unknown handle: ignored
  f.emit({ handle: 7, frame: FRAMES + 10, frames: STREAM_BLOCK_FRAMES }) // past the end: ignored
  await settle()
  assert.deepEqual(f.bins.map((b) => [b.offset, b.frames, b.flags, b.first]).sort((a, b) => a[0]! - b[0]!), [
    [STREAM_BLOCK_FRAMES * 5, STREAM_BLOCK_FRAMES, CHUNK_FLAG_STREAM_ANSWER, STREAM_BLOCK_FRAMES * 5],
    [STREAM_BLOCK_FRAMES * 20, STREAM_BLOCK_FRAMES, CHUNK_FLAG_STREAM_ANSWER, STREAM_BLOCK_FRAMES * 20],
  ])

  // a second handle of the same sample reuses the file (no second decode, budget not resent)
  f.requests.length = 0
  assert.equal((await s.load(spec(8))).ok, true)
  assert.equal(n.n, 1)
  assert.deepEqual(f.requests.map((q) => q['type']), ['streamClip', 'endClip'])

  await s.unload(7)
  assert.deepEqual(f.requests.at(-1), { type: 'unloadClip', handle: 7 })
  assert.equal(s.has(7), false)
  f.bins.length = 0
  f.emit({ handle: 7, frame: STREAM_BLOCK_FRAMES, frames: STREAM_BLOCK_FRAMES })
  await settle()
  assert.equal(f.bins.length, 0, 'an unloaded handle is not answered')

  await s.dispose()
  assert.equal(fs.existsSync(s.directory), false, 'the session cache is deleted')
  f.emit({ handle: 8, frame: STREAM_BLOCK_FRAMES, frames: STREAM_BLOCK_FRAMES })
  await settle()
  assert.equal(f.bins.length, 0, 'nothing is answered after dispose')
  assert.equal((await s.load(spec(9))).ok, false)
})

test('a service restart resends the budget and every streamed head', async () => {
  const f = fakeService()
  const s = new SamplerStreamer({ service: f.svc, bin: 'ffmpeg', root, decode: fakeDecode({ n: 0 }), headFrames: 100 })
  await s.load(spec(3))
  f.requests.length = 0
  for (const l of f.ready) l(true)
  await settle()
  assert.deepEqual(f.requests.map((q) => q['type']), ['streamBudget', 'streamClip', 'endClip'])
  await s.dispose()
})

test('quota and decode failures leave no file and no service clip (caller falls back to RAM)', async () => {
  const f = fakeService()
  const small = new SamplerStreamer({ service: f.svc, bin: 'ffmpeg', root, decode: fakeDecode({ n: 0 }), quotaBytes: 1024 })
  assert.deepEqual(await small.load(spec(1)), { ok: false, error: 'the sample stream cache is full' })
  const broken = new SamplerStreamer({ service: f.svc, bin: 'ffmpeg', root, decode: fakeDecode({ n: 0 }, 'decode failed') })
  assert.deepEqual(await broken.load(spec(2)), { ok: false, error: 'decode failed' })
  assert.deepEqual(fs.readdirSync(broken.directory), [])
  assert.equal(f.requests.filter((q) => q['type'] === 'streamClip').length, 0)
  await small.dispose(); await broken.dispose()
})

test('quota evicts unused files oldest first', async () => {
  const f = fakeService()
  const other = path.join(tmp, 'other.wav')
  fs.writeFileSync(other, 'other')
  const s = new SamplerStreamer({ service: f.svc, bin: 'ffmpeg', root, decode: fakeDecode({ n: 0 }), quotaBytes: (FRAMES + STREAM_BLOCK_FRAMES) * 8 + 1000 })
  assert.equal((await s.load(spec(1))).ok, true)
  assert.equal((await s.load({ ...spec(2), ref: other })).ok, false, 'in use: cannot evict')
  await s.unload(1)
  assert.equal((await s.load({ ...spec(2), ref: other })).ok, true, 'unused file evicted')
  assert.equal(fs.readdirSync(s.directory).length, 1)
  await s.dispose()
})

test('the first use purges files an earlier run left under the root', async () => {
  // the purge runs once per process and root: use a fresh root here
  const root2 = path.join(tmp, 'tmp2', 'sampler-stream')
  fs.mkdirSync(path.join(root2, 'old'), { recursive: true })
  fs.writeFileSync(path.join(root2, 'old', 'x.pcm'), 'stale')
  const s = new SamplerStreamer({ service: fakeService().svc, bin: 'ffmpeg', root: root2, decode: fakeDecode({ n: 0 }) })
  assert.equal((await s.load(spec(1))).ok, true)
  assert.equal(fs.existsSync(path.join(root2, 'old')), false)
  await s.dispose()
})

test('Sampler memory choices: validation and labels', () => {
  assert.equal(isSampleStreamBudgetMb(512), true)
  assert.equal(isSampleStreamBudgetMb(3000), false)
  assert.equal(isSampleStreamBudgetMb('512'), false)
  assert.deepEqual(SAMPLE_STREAM_BUDGET_CHOICES_MB.map(sampleStreamBudgetLabel), ['256 MB', '512 MB (default)', '1 GB', '2 GB', '4 GB'])
})

test.after(() => fs.rmSync(tmp, { recursive: true, force: true }))
