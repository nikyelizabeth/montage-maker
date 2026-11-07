import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import { FFMPEG } from '../src/main/ffmpeg'
import { decodeToStereo } from '../src/main/audioDecode'
import { MAX_BINARY_BYTES, requiredVersion, validateIncoming, validateRequest } from '../src/shared/audioProtocol'
import {
  BYTES_PER_FRAME, CreditWindow, MAX_CHUNK_FRAMES, decodeClipChunk, downmixMatrix, downmixToStereo, encodeClipChunk, neededChunks,
  peakCacheKey, planStream, resampledLength, timelineSegments, type PlannerClip
} from '../src/shared/audioStream'

// ---------------------------------------------------------------- protocol

test('v3 requests validate and need protocol 3', () => {
  for (const t of ['loadClip', 'endClip', 'unloadClip', 'dropClipRange']) assert.equal(requiredVersion(t), 3)
  assert.equal(requiredVersion('transport'), 1)
  assert.ok(validateRequest({ type: 'loadClip', id: 1, handle: 7, sampleRate: 48000, frames: 1000 }).ok)
  assert.ok(validateRequest({ type: 'endClip', id: 2, handle: 7, frames: 0 }).ok)
  assert.ok(validateRequest({ type: 'unloadClip', id: 3, handle: 7 }).ok)
  assert.ok(validateRequest({ type: 'dropClipRange', id: 4, handle: 7, offset: 0, frames: 10 }).ok)
  // loop range and locate (existing transport requests) stay valid next to the new ones
  assert.ok(validateRequest({ type: 'transport', id: 5, action: 'loop', start: 10, end: 20, enabled: true }).ok)
  assert.ok(validateRequest({ type: 'transport', id: 6, action: 'locate', position: 99 }).ok)
})

test('v3 requests reject bad fields', () => {
  const bad = (m: object): boolean => !validateRequest({ id: 1, ...m }).ok
  assert.ok(bad({ type: 'loadClip', handle: 0, sampleRate: 48000, frames: 10 }))
  assert.ok(bad({ type: 'loadClip', handle: 1.5, sampleRate: 48000, frames: 10 }))
  assert.ok(bad({ type: 'loadClip', handle: 1, sampleRate: 12345, frames: 10 }))
  assert.ok(bad({ type: 'loadClip', handle: 1, sampleRate: 48000, frames: 0 }))
  assert.ok(bad({ type: 'loadClip', handle: 1, sampleRate: 48000, frames: 10, path: 'C:\\x.wav' }))
  assert.ok(bad({ type: 'loadClip', handle: 1, sampleRate: 48000, frames: 2 ** 32 }))
  assert.ok(bad({ type: 'unloadClip', handle: -1 }))
  assert.ok(bad({ type: 'dropClipRange', handle: 1, offset: 0xffffffff, frames: 5 }))
  assert.ok(bad({ type: 'endClip', handle: 1, frames: NaN }))
})

test('clipAck is an accepted event', () => {
  assert.ok(validateIncoming({ type: 'event', name: 'clipAck', data: { handle: 1, offset: 0, frames: 10 } }).ok)
})

test('binary chunk round trip and rejection', () => {
  const s = new Float32Array([0.5, -0.5, 1, -1, 0, 0.25])
  const p = encodeClipChunk(9, 4096, s)
  assert.equal(p.byteLength, 16 + 3 * BYTES_PER_FRAME)
  const d = decodeClipChunk(p)
  assert.ok(d.ok)
  if (d.ok) {
    assert.equal(d.value.handle, 9)
    assert.equal(d.value.offsetFrames, 4096)
    assert.equal(d.value.frames, 3)
    assert.deepEqual([...d.value.samples], [...s])
  }
  assert.ok(!decodeClipChunk(p.slice(0, p.byteLength - 1)).ok)
  assert.ok(!decodeClipChunk(new Uint8Array(8)).ok)
  const nan = encodeClipChunk(9, 0, new Float32Array([0, 0]))
  new DataView(nan.buffer).setFloat32(16, NaN, true)
  assert.ok(!decodeClipChunk(nan).ok)
  const flags = encodeClipChunk(9, 0, new Float32Array([0, 0]))
  new DataView(flags.buffer).setUint32(12, 1, true)
  assert.ok(!decodeClipChunk(flags).ok)
  assert.throws(() => encodeClipChunk(0, 0, s))
  assert.throws(() => encodeClipChunk(1, 0, new Float32Array(3)))
  assert.ok(16 + MAX_CHUNK_FRAMES * BYTES_PER_FRAME <= MAX_BINARY_BYTES)
  assert.throws(() => encodeClipChunk(1, 0, new Float32Array((MAX_CHUNK_FRAMES + 1) * 2)))
})

// ---------------------------------------------------------------- resample and downmix

test('resample length math', () => {
  assert.equal(resampledLength(48000, 48000, 48000), 48000)
  assert.equal(resampledLength(44100, 44100, 48000), 48000)
  assert.equal(resampledLength(96000, 96000, 44100), 44100)
  assert.equal(resampledLength(1, 44100, 48000), 2)
  assert.equal(resampledLength(0, 44100, 48000), 0)
  assert.throws(() => resampledLength(10, 0, 48000))
})

test('downmix: mono centred, stereo exact, surround normalised, LFE dropped', () => {
  assert.deepEqual([...downmixToStereo(new Float32Array([0.3, -0.2]), 1)], [...new Float32Array([0.3, 0.3, -0.2, -0.2])])
  const st = new Float32Array([0.1, -0.7, 0.333, 1])
  assert.deepEqual([...downmixToStereo(st, 2)], [...st])
  // full-scale in every channel never exceeds full scale
  for (const n of [3, 4, 5, 6, 8]) {
    const m = downmixMatrix(n)!
    const sumL = m.left.reduce((a, b) => a + b, 0)
    const sumR = m.right.reduce((a, b) => a + b, 0)
    assert.ok(sumL <= 1 + 1e-9 && sumR <= 1 + 1e-9, `${n} channels`)
  }
  // 5.1: LFE (index 3) contributes nothing; centre (2) goes to both sides equally
  const six = downmixMatrix(6)!
  assert.equal(six.left[3], 0)
  assert.equal(six.right[3], 0)
  assert.equal(six.left[2], six.right[2])
  assert.equal(six.left[5], 0)
  assert.equal(six.right[4], 0)
  assert.equal(downmixMatrix(7), null)
  assert.equal(downmixMatrix(9), null)
  assert.equal(downmixMatrix(0), null)
  assert.throws(() => downmixToStereo(new Float32Array(7), 7))
})

// ---------------------------------------------------------------- peak cache keys

test('peak cache keys: stable, distinct by rate/source, file-name safe', () => {
  const fp = { size: 1000, mtimeMs: 1700000000123.7 }
  const k = peakCacheKey('media/ab:c', 48000, 256, fp)
  assert.equal(k, peakCacheKey('media/ab:c', 48000, 256, fp))
  assert.match(k, /^[A-Za-z0-9_-]+$/)
  assert.notEqual(k, peakCacheKey('media/ab:c', 44100, 256, fp))
  assert.notEqual(k, peakCacheKey('media/ab:c', 48000, 512, fp))
  assert.notEqual(k, peakCacheKey('media/ab:c', 48000, 256, { size: 1001, mtimeMs: fp.mtimeMs }))
  assert.notEqual(k, peakCacheKey('media/ab:c', 48000, 256, { size: 1000, mtimeMs: fp.mtimeMs + 1 }))
  assert.throws(() => peakCacheKey('', 48000, 256, fp))
  assert.throws(() => peakCacheKey('a', 48000, 256, { size: -1, mtimeMs: 0 }))
})

// ---------------------------------------------------------------- planner

const clip = (handle: number, start: number, length: number, sourceOffset = 0, sourceFrames = length): PlannerClip => ({ handle, start, length, sourceOffset, sourceFrames })

test('timeline segments: linear, loop wrap, loop shorter than window, playhead past loop', () => {
  assert.deepEqual(timelineSegments(100, 50, null), [{ from: 100, to: 150 }])
  const loop = { enabled: true, start: 1000, end: 2000 }
  assert.deepEqual(timelineSegments(1900, 300, loop), [{ from: 1900, to: 2000 }, { from: 1000, to: 1200 }])
  assert.deepEqual(timelineSegments(1900, 5000, loop), [{ from: 1900, to: 2000 }, { from: 1000, to: 2000 }])
  assert.deepEqual(timelineSegments(2500, 100, loop), [{ from: 2500, to: 2600 }])
  assert.deepEqual(timelineSegments(0, 0, null), [])
  assert.deepEqual(timelineSegments(100, 50, { enabled: false, start: 0, end: 10 }), [{ from: 100, to: 150 }])
})

test('needed chunks: clip offsets, trim and urgency order', () => {
  // clip starts at 1000 on the timeline, plays source from frame 500 for 3000 frames; chunk = 1024
  const c = clip(1, 1000, 3000, 500, 10000)
  const n = neededChunks([c], [{ from: 0, to: 2000 }], 1024)
  // timeline 1000..2000 -> source 500..1500 -> chunks 0 and 1
  assert.deepEqual(n.map((x) => x.index), [0, 1])
  assert.equal(n[0]!.needIn, 1000)
  assert.equal(n[1]!.offsetFrames, 1024)
  assert.equal(n[1]!.needIn, 1000 + (1024 - 500))
  // last chunk is short
  const t = neededChunks([clip(2, 0, 2500)], [{ from: 0, to: 2500 }], 1024)
  assert.deepEqual(t.map((x) => x.frames), [1024, 1024, 452])
  // source shorter than clip length: nothing beyond the source
  const s = neededChunks([clip(3, 0, 5000, 0, 1500)], [{ from: 0, to: 5000 }], 1024)
  assert.deepEqual(s.map((x) => x.frames), [1024, 476])
})

test('planStream: sends window ahead, skips held, wraps at loop', () => {
  const clips = [clip(1, 0, 10_000)]
  const base = { clips, playhead: 0, loop: null, windowFrames: 2048, chunkFrames: 1024, held: new Map<string, number>(), maxCacheBytes: 1 << 30, tick: 1 }
  const p = planStream(base)
  assert.deepEqual(p.send.map((x) => x.index), [0, 1])
  const p2 = planStream({ ...base, held: new Map([['1:0', 0]]) })
  assert.deepEqual(p2.send.map((x) => x.index), [1])
  // loop wrap: playhead near loop end pulls in the loop start
  const lp = planStream({ ...base, clips: [clip(1, 0, 10_000)], playhead: 4000, windowFrames: 1500, loop: { enabled: true, start: 0, end: 4096 } })
  assert.deepEqual(lp.send.map((x) => x.index).sort((a, b) => a - b), [0, 1, 3])
  assert.equal(lp.send[0]!.index, 3) // the chunk needed first goes first
})

test('planStream: cache limit evicts oldest unneeded, never needed, drops overflow', () => {
  const clips = [clip(1, 0, 8192)]
  const chunkBytes = 1024 * BYTES_PER_FRAME
  const held = new Map<string, number>([['1:6', 1], ['1:7', 5]])
  // budget for 2 chunks: both held ones must go to fit needed chunks 0 and 1
  const p = planStream({ clips, playhead: 0, loop: null, windowFrames: 2048, chunkFrames: 1024, held, maxCacheBytes: 2 * chunkBytes, tick: 9 })
  assert.deepEqual(p.send.map((x) => x.index), [0, 1])
  assert.deepEqual(p.evict.map((x) => x.index), [6, 7])
  // needed chunks are not evicted even when over budget; later ones are left out
  const heldNeeded = new Map<string, number>([['1:0', 1]])
  const q = planStream({ clips, playhead: 0, loop: null, windowFrames: 4096, chunkFrames: 1024, held: heldNeeded, maxCacheBytes: 2 * chunkBytes, tick: 9 })
  assert.deepEqual(q.evict, [])
  assert.deepEqual(q.send.map((x) => x.index), [1])
})

// ---------------------------------------------------------------- credit window (backpressure)

test('credit window blocks when full and resumes in order on ack', async () => {
  const w = new CreditWindow(MAX_BINARY_BYTES)
  const order: number[] = []
  assert.equal(await w.acquire(MAX_BINARY_BYTES), true)
  const a = w.acquire(1000).then(() => order.push(1))
  const b = w.acquire(1000).then(() => order.push(2))
  await new Promise((r) => setTimeout(r, 10))
  assert.deepEqual(order, [])
  w.ack(MAX_BINARY_BYTES)
  await Promise.all([a, b])
  assert.deepEqual(order, [1, 2])
  assert.equal(w.pending, 2000)
  const c = w.acquire(MAX_BINARY_BYTES)
  w.close()
  assert.equal(await c, false)
  assert.equal(await w.acquire(1), false)
})

// ---------------------------------------------------------------- FFmpeg decode (real ffmpeg, generated fixtures)

function wavBytes(rate: number, channels: number, samples: Int16Array): Buffer {
  const data = Buffer.alloc(samples.length * 2)
  samples.forEach((s, i) => data.writeInt16LE(s, i * 2))
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8)
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(channels, 22); h.writeUInt32LE(rate, 24)
  h.writeUInt32LE(rate * channels * 2, 28); h.writeUInt16LE(channels * 2, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36); h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}

async function collect(gen: ReturnType<typeof decodeToStereo>): Promise<{ chunks: number; samples: Float32Array; total: number }> {
  const parts: Float32Array[] = []
  let offsetCheck = 0
  for (;;) {
    const r = await gen.next()
    if (r.done) {
      const samples = new Float32Array(parts.reduce((n, p) => n + p.length, 0))
      let o = 0
      for (const p of parts) { samples.set(p, o); o += p.length }
      return { chunks: parts.length, samples, total: r.value }
    }
    assert.equal(r.value.offsetFrames, offsetCheck)
    offsetCheck += r.value.samples.length / 2
    parts.push(r.value.samples)
  }
}

test('decode: same-rate stereo is bit-exact (s16/32768) and chunked', async () => {
  const frames = 5000
  const pcm = new Int16Array(frames * 2)
  for (let i = 0; i < frames; i++) { pcm[i * 2] = ((i * 37) % 60000) - 30000; pcm[i * 2 + 1] = 32767 - ((i * 11) % 60000) }
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-stream-'))
  try {
    const f = path.join(dir, 'a.wav')
    writeFileSync(f, wavBytes(48000, 2, pcm))
    const r = await collect(decodeToStereo({ bin: FFMPEG, input: { path: f }, sampleRate: 48000, sourceChannels: 2, chunkFrames: 1024 }))
    assert.equal(r.total, frames)
    assert.equal(r.chunks, 5)
    for (let i = 0; i < pcm.length; i++) assert.equal(r.samples[i], pcm[i]! / 32768, `sample ${i}`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('decode: mono is centred, resample 44.1k to 48k has the expected length, input from a stream (no file)', async () => {
  const frames = 44100
  const pcm = new Int16Array(frames)
  for (let i = 0; i < frames; i++) pcm[i] = Math.round(Math.sin((2 * Math.PI * 440 * i) / 44100) * 16000)
  const r = await collect(decodeToStereo({ bin: FFMPEG, input: { stream: Readable.from([wavBytes(44100, 1, pcm)]) }, sampleRate: 48000, sourceChannels: 1 }))
  const expect = resampledLength(frames, 44100, 48000)
  assert.ok(Math.abs(r.total - expect) <= 2, `got ${r.total}, expected about ${expect}`)
  assert.equal(r.samples.length, r.total * 2)
  let peak = 0
  for (let i = 0; i < r.total; i++) {
    assert.equal(r.samples[i * 2], r.samples[i * 2 + 1])
    peak = Math.max(peak, Math.abs(r.samples[i * 2]!))
  }
  assert.ok(peak > 0.45 && peak < 0.52, `peak ${peak}`)
})

test('decode: gen.return() resolves only after ffmpeg has exited, so the input file is deletable at once', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-stream-'))
  try {
    const f = path.join(dir, 'long.wav')
    writeFileSync(f, wavBytes(48000, 2, new Int16Array(48000 * 20 * 2)))
    for (let i = 0; i < 8; i++) {
      const g = decodeToStereo({ bin: FFMPEG, input: { path: f }, sampleRate: 48000, sourceChannels: 2, chunkFrames: 4096 })
      assert.ok(!(await g.next()).done) // ffmpeg is running and holds the file open
      await g.return(0)
      // No retries: a still-running ffmpeg keeps the file open and Windows refuses the removal with EPERM/EBUSY.
      rmSync(f, { force: true, maxRetries: 0 })
      writeFileSync(f, wavBytes(48000, 2, new Int16Array(48000 * 20 * 2)))
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('decode: backpressure (consumer pausing) and abort kill the process; bad input throws', async () => {
  const frames = 48000 * 20
  const pcm = new Int16Array(frames * 2)
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-stream-'))
  try {
    const f = path.join(dir, 'long.wav')
    writeFileSync(f, wavBytes(48000, 2, pcm))
    const ac = new AbortController()
    const g = decodeToStereo({ bin: FFMPEG, input: { path: f }, sampleRate: 48000, sourceChannels: 2, chunkFrames: 4096, signal: ac.signal })
    const first = await g.next()
    assert.ok(!first.done)
    await new Promise((r) => setTimeout(r, 200)) // consumer stalls; the pipe fills and ffmpeg waits
    ac.abort()
    await assert.rejects(async () => { for (;;) { const r = await g.next(); if (r.done) return } }, /aborted/)
    await assert.rejects(collect(decodeToStereo({ bin: FFMPEG, input: { path: path.join(dir, 'missing.wav') }, sampleRate: 48000, sourceChannels: 2 })), /decode failed/)
    await assert.rejects(collect(decodeToStereo({ bin: FFMPEG, input: { path: f }, sampleRate: 48000, sourceChannels: 7 })), /unsupported channel count/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
