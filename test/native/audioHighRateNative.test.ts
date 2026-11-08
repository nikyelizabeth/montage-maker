// REAL native service at 176.4 and 192 kHz, headless (null device, manual clock): exact-length offline render to WAV with the right
// rate in the header, real-time capture equals the offline render, tone frequency matches the 48 kHz render, and bit-exact recording
// with exact frame counts. Run with `npm run test:native` after `npm run build:native`.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { AudioRenderJobs, plainSink, type RenderJobParams } from '../../src/main/audioRender'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import type { GraphDescription } from '../../src/shared/audioGraph'
import { nullInputSample } from '../../src/shared/audioProtocol'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const make = () => new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })

async function req(svc: AudioService, r: Parameters<AudioService['request']>[0]) {
  const reply = await svc.request(r)
  assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
  return reply.ok ? reply.result : {}
}

const graph: GraphDescription = { tracks: [{ id: 't', clips: [{ start: 0, length: 1_000_000, source: { kind: 'sine', freq: 440, amp: 0.5 } }] }] }

interface Wav { rate: number; bits: number; channels: number; frames: number; left: Float64Array }
function parseWav(file: Buffer): Wav {
  assert.equal(file.toString('latin1', 0, 4), 'RIFF')
  let p = 12
  let rate = 0, bits = 0, channels = 0
  while (p + 8 <= file.length) {
    const id = file.toString('latin1', p, p + 4)
    const len = file.readUInt32LE(p + 4)
    if (id === 'fmt ') { channels = file.readUInt16LE(p + 10); rate = file.readUInt32LE(p + 12); bits = file.readUInt16LE(p + 22) }
    if (id === 'data') {
      assert.equal(bits, 24)
      const frames = len / (channels * 3)
      const left = new Float64Array(frames)
      for (let i = 0; i < frames; i++) left[i] = file.readIntLE(p + 8 + i * channels * 3, 3) / 2 ** 23
      return { rate, bits, channels, frames, left }
    }
    p += 8 + len
  }
  throw new Error('no data chunk')
}

/** Frequency from rising zero crossings (interpolated first/last) over the whole file. */
function toneHz(w: Wav): number {
  const xs: number[] = []
  for (let i = 1; i < w.frames; i++) {
    const a = w.left[i - 1]!, b = w.left[i]!
    if (a < 0 && b >= 0) xs.push(i - 1 + -a / (b - a))
  }
  assert.ok(xs.length > 20, 'enough cycles')
  return ((xs.length - 1) * w.rate) / (xs[xs.length - 1]! - xs[0]!)
}

async function renderWav(svc: AudioService, jobs: AudioRenderJobs, dir: string, sampleRate: number, length: number): Promise<{ id: string; wav: Buffer }> {
  const file = path.join(dir, `r${sampleRate}.wav`)
  const p: RenderJobParams = {
    title: 'Mix', file, request: { range: { kind: 'selection', start: 0, end: length }, bitDepth: 24, dither: 'none' }, sampleRate, startSample: 0, lengthSamples: length,
    prepare: async () => { await req(svc, { type: 'setGraph', graph }); return { ok: true, missing: [], failed: [] } },
    openSink: () => plainSink(file)
  }
  const r = jobs.add(p)
  assert.ok(r.ok, r.ok ? '' : r.error)
  await jobs.idle()
  const s = jobs.list().find((j) => j.id === (r as { id: string }).id)!
  assert.equal(s.status, 'done', s.error ?? '')
  return { id: s.id, wav: fs.readFileSync(file) }
}

test('offline render at 176.4 / 192 kHz: exact frame count, rate in the WAV header, 440 Hz tone matches the 48 kHz render, real-time capture equals the render', { skip, timeout: 120000 }, async () => {
  const svc = make()
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-hirate-'))
  try {
    assert.equal(await svc.ensureStarted(), true)
    const jobs = new AudioRenderJobs(svc)
    const ref = parseWav((await renderWav(svc, jobs, dir, 48000, 24000)).wav)
    assert.equal(ref.rate, 48000)
    const refHz = toneHz(ref)
    assert.ok(Math.abs(refHz - 440) < 2, `48 kHz tone ${refHz}`)
    for (const rate of [176400, 192000]) {
      const length = rate / 2 + 7 // half a second plus an odd tail
      const r = await renderWav(svc, jobs, dir, rate, length)
      const w = parseWav(r.wav)
      assert.deepEqual([w.rate, w.channels, w.bits, w.frames], [rate, 2, 24, length])
      const hz = toneHz(w)
      assert.ok(Math.abs(hz - 440) < 2, `${rate} Hz tone is ${hz}`)
      assert.ok(Math.abs(hz - refHz) < 2, 'tone agrees with the 48 kHz render')
      // real-time path (manual clock) equals the offline render
      await req(svc, { type: 'openNullDevice', sampleRate: rate, bufferFrames: 256, manual: true })
      await req(svc, { type: 'setGraph', graph })
      await req(svc, { type: 'transport', action: 'locate', position: 0 })
      await req(svc, { type: 'captureStart', frames: length })
      await req(svc, { type: 'transport', action: 'play' })
      await req(svc, { type: 'advanceNull', frames: length })
      const cap = await req(svc, { type: 'captureRead' })
      assert.equal(cap['frames'], length)
      await req(svc, { type: 'closeDevice' })
      const res = jobs.result(r.id)!
      assert.equal(res.frames, length)
      assert.equal(String(res.floatHash), String(cap['floatHash']), `${rate}: real-time equals offline`)
    }
  } finally {
    await svc.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('bench: offline render of 4 seconds at 48 kHz vs 192 kHz (cost is reported, not asserted tightly)', { skip, timeout: 120000 }, async () => {
  const svc = make()
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-hibench-'))
  try {
    assert.equal(await svc.ensureStarted(), true)
    const jobs = new AudioRenderJobs(svc)
    const ms: Record<number, number> = {}
    for (const rate of [48000, 192000, 48000, 192000]) {
      const t0 = performance.now()
      await renderWav(svc, jobs, dir, rate, rate * 4)
      ms[rate] = Math.min(ms[rate] ?? Infinity, performance.now() - t0)
    }
    console.log(`BENCH 4 s render best-of-2: 48 kHz ${ms[48000]!.toFixed(0)} ms, 192 kHz ${ms[192000]!.toFixed(0)} ms, ratio ${(ms[192000]! / ms[48000]!).toFixed(2)}`)
    assert.ok(ms[192000]! < ms[48000]! * 12 + 2000, 'a 192 kHz render must stay within a small multiple of the 48 kHz cost')
  } finally {
    await svc.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

function expectedHash(first: number, frames: number, inputs: number[]): string {
  const mask = (1n << 64n) - 1n
  const f = new Float32Array(1)
  const u = new Uint32Array(f.buffer)
  let h = 1469598103934665603n
  for (let n = first; n < first + frames; n++)
    for (const ch of inputs) {
      f[0] = Math.fround(nullInputSample(n, ch))
      h = ((h ^ BigInt(u[0]!)) * 1099511628211n) & mask
    }
  return h.toString(16).replace(/^0+/, '')
}

test('recording at 176.4 / 192 kHz: exact recorded frame count, nothing lost, bit-exact signal', { skip, timeout: 120000 }, async () => {
  const svc = make()
  try {
    assert.equal(await svc.ensureStarted(), true)
    for (const rate of [176400, 192000]) {
      await req(svc, { type: 'openNullDevice', sampleRate: rate, bufferFrames: 512, manual: true })
      await req(svc, { type: 'setNullInput', channels: 2 })
      await req(svc, { type: 'recConfigure', tracks: [[0, 1]] })
      await req(svc, { type: 'recTrack', track: 0, armed: true })
      await req(svc, { type: 'recStart' })
      const frames = rate * 2 + 13
      await req(svc, { type: 'advanceNull', frames })
      const stopped = await req(svc, { type: 'recStop' })
      const t = (stopped['tracks'] as { recordedFrames: number; lostFrames: number }[])[0]!
      assert.equal(t.recordedFrames, frames, `${rate}: recorded frames`)
      assert.equal(t.lostFrames, 0)
      const s = await req(svc, { type: 'recSinkRead', track: 0 })
      assert.equal(s['frames'], frames)
      assert.equal(String(s['floatHash']).replace(/^0+/, ''), expectedHash(0, frames, [0, 1]), `${rate}: bit exact`)
      assert.equal((await req(svc, { type: 'recStatus' }))['sinkDroppedFrames'], 0)
      await req(svc, { type: 'closeDevice' })
    }
  } finally {
    await svc.stop()
  }
})
