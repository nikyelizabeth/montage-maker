// REAL native service, offline WAV render (DAW-B8), headless: no audio device. The render is pulled from the service by main's job code
// (src/main/audioRender.ts) and written to disk by main; the service never writes a file. Skipped when the binary is missing.
// Run with `npm run test:native` after `npm run build:native`.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { AudioRenderJobs, encryptedSink, plainSink, type MediaPrep, type RenderJobParams } from '../../src/main/audioRender'
import { deriveAudio, encryptedDest, plainDest } from '../../src/main/derivedAudio'
import { realtimeCapture } from '../../src/main/realtimeBounce'
import { derivedCommands, planDerived, unfreezeCommands } from '../../src/shared/music/derivedAudio'
import { planInstrumentBounce } from '../../src/shared/music/instrumentBounce'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { decryptChunked } from '../../src/main/chunked'
import type { GraphClip, GraphDescription } from '../../src/shared/audioGraph'
import { DITHER_SEED, type RenderBitDepth, type RenderDither } from '../../src/shared/audioRender'
import { encodeClipChunk } from '../../src/shared/audioStream'
import { TempoMap } from '../../src/shared/music/timebase'
import { graphTempoMap } from '../../src/shared/music/graphTempo'
import { sectionToGraph } from '../../src/shared/audioPlayback'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicCommand, type MusicSource } from '../../src/shared/music/model'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const make = () => new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
const f = Math.fround
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const SR = 48000

async function req(svc: AudioService, r: Parameters<AudioService['request']>[0]) {
  const reply = await svc.request(r)
  assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
  return reply.ok ? reply.result : {}
}

async function stream(svc: AudioService, handle: number, pcm: Float32Array) {
  const frames = pcm.length / 2
  await req(svc, { type: 'loadClip', handle, sampleRate: SR, frames })
  for (let off = 0; off < frames; off += 4096) {
    const n = Math.min(4096, frames - off)
    assert.equal(svc.sendBinary(encodeClipChunk(handle, off, pcm.subarray(off * 2, (off + n) * 2))), true)
  }
  await req(svc, { type: 'endClip', handle, frames })
}

/** Stereo fixture that is never exactly zero. */
function fixture(n: number, phase = 0): Float32Array {
  const a = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    a[2 * i] = f(Math.sin((i + 1 + phase) * 0.01) * 0.8 + 0.001)
    a[2 * i + 1] = f(Math.cos((i + 1 + phase) * 0.013) * 0.6 + 0.001)
  }
  return a
}

const audio = (handle: number, start: number, length: number, extra: Partial<GraphClip['source']> = {}): GraphClip => ({ start, length, source: { kind: 'audio', handle, ...extra } })
const click = (start: number): GraphClip => ({ start, length: 1, source: { kind: 'click', amp: 0.5 } })

interface Wav { format: number; channels: number; rate: number; bits: number; frames: number; data: Buffer; headerLen: number }
function parseWav(file: Buffer): Wav {
  assert.equal(file.toString('latin1', 0, 4), 'RIFF')
  assert.equal(file.toString('latin1', 8, 12), 'WAVE')
  assert.equal(file.readUInt32LE(4), file.length - 8, 'RIFF size matches the file')
  let p = 12
  let fmt: Buffer | null = null
  while (p + 8 <= file.length) {
    const id = file.toString('latin1', p, p + 4)
    const len = file.readUInt32LE(p + 4)
    if (id === 'fmt ') fmt = file.subarray(p + 8, p + 8 + len)
    if (id === 'data') {
      assert.ok(fmt, 'fmt before data')
      const channels = fmt.readUInt16LE(2)
      const bits = fmt.readUInt16LE(14)
      const data = file.subarray(p + 8, p + 8 + len)
      assert.equal(p + 8 + len, file.length, 'data chunk ends the file')
      return { format: fmt.readUInt16LE(0), channels, rate: fmt.readUInt32LE(4), bits, frames: len / (channels * (bits / 8)), data, headerLen: p + 8 }
    }
    p += 8 + len
  }
  throw new Error('no data chunk')
}

/** Sample `i` (frame) of channel `c` as a float-equivalent integer (PCM) or float. */
function sampleAt(w: Wav, frame: number, c: number): number {
  const at = (frame * w.channels + c) * (w.bits / 8)
  if (w.bits === 32) return w.data.readFloatLE(at)
  if (w.bits === 16) return w.data.readInt16LE(at)
  return w.data.readIntLE(at, 3)
}
const quant = (x: number, bits: number): number => Math.min(2 ** (bits - 1) - 1, Math.max(-(2 ** (bits - 1)), Math.floor(x * 2 ** (bits - 1) + 0.5)))
const sha = (b: Buffer | Uint8Array): string => createHash('sha256').update(b).digest('hex')

interface Harness { svc: AudioService; jobs: AudioRenderJobs; dir: string }
async function withHarness(fn: (h: Harness) => Promise<void>) {
  const svc = make()
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-render-'))
  try {
    assert.equal(await svc.ensureStarted(), true)
    await fn({ svc, jobs: new AudioRenderJobs(svc), dir })
  } finally {
    await svc.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

const ok = async (): Promise<MediaPrep> => ({ ok: true, missing: [], failed: [] })

function params(h: Harness, name: string, o: { graph?: GraphDescription; start?: number; length: number; bits?: RenderBitDepth; dither?: RenderDither; prepare?: () => Promise<MediaPrep>; sink?: RenderJobParams['openSink'] }): RenderJobParams {
  const file = path.join(h.dir, name)
  return {
    title: 'Mix',
    file,
    request: { range: { kind: 'selection', start: o.start ?? 0, end: (o.start ?? 0) + o.length }, bitDepth: o.bits ?? 24, dither: o.dither ?? 'none' },
    sampleRate: SR,
    startSample: o.start ?? 0,
    lengthSamples: o.length,
    prepare: o.prepare ?? (async () => {
      if (o.graph) await req(h.svc, { type: 'setGraph', graph: o.graph })
      return ok()
    }),
    openSink: o.sink ?? (() => plainSink(file))
  }
}

async function render(h: Harness, name: string, o: Parameters<typeof params>[2]): Promise<{ id: string; file: string; wav: Buffer }> {
  const p = params(h, name, o)
  const r = h.jobs.add(p)
  assert.ok(r.ok, r.ok ? '' : r.error)
  await h.jobs.idle()
  const s = h.jobs.list().find((j) => j.id === (r as { id: string }).id)!
  assert.equal(s.status, 'done', s.error ?? '')
  return { id: s.id, file: p.file, wav: fs.readFileSync(p.file) }
}

test('click track at 120 bpm: clicks sit on the beat, the rest is silence, length equals the model', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    const beat = SR / 2 // 120 bpm, 48 kHz
    const clips = [0, 1, 2, 3].map((n) => click(n * beat))
    const length = 3 * beat + 1 // last click start + 1
    const r = await render(h, 'click.wav', { graph: { tracks: [{ id: 't', clips }] }, length })
    const w = parseWav(r.wav)
    assert.deepEqual([w.format, w.channels, w.rate, w.bits, w.frames], [1, 2, SR, 24, length])
    const pl = f(Math.cos(Math.PI / 4)), pr = f(Math.sin(Math.PI / 4))
    for (const n of [0, 1, 2, 3]) {
      assert.equal(sampleAt(w, n * beat, 0), quant(f(0.5 * pl), 24), `left click ${n}`)
      assert.equal(sampleAt(w, n * beat, 1), quant(f(0.5 * pr), 24), `right click ${n}`)
    }
    for (const i of [1, 100, beat - 1, beat + 1, 2 * beat + 5]) assert.equal(sampleAt(w, i, 0), 0, `silent at ${i}`)
  }))

test('two overlapping clips with fades: exact sample values, 16 / 24 bit and 32-bit float', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    const a = fixture(10000), b = fixture(10000, 5000)
    await stream(h.svc, 1, a)
    await stream(h.svc, 2, b)
    const g: GraphDescription = { tracks: [{ id: 't', clips: [audio(1, 0, 10000, { fadeOut: 2000 }), audio(2, 8000, 10000, { fadeIn: 2000 })] }] }
    const fade = (k: number, len: number, fi: number, fo: number): number => {
      let x = 1
      if (fi > 0 && k < fi) x *= k / fi
      const j = len - 1 - k
      if (fo > 0 && j < fo) x *= j / fo
      return f(x)
    }
    const expect = (i: number, ch: number): number => {
      let sum = 0
      if (i < 10000) sum = f(sum + f(a[2 * i + ch]! * fade(i, 10000, 0, 2000)))
      if (i >= 8000 && i < 18000) {
        const k = i - 8000
        sum = f(sum + f(b[2 * k + ch]! * fade(k, 10000, 2000, 0)))
      }
      return sum
    }
    const length = 18000
    for (const bits of [24, 16, 32] as const) {
      const r = await render(h, `ov${bits}.wav`, { graph: g, length, bits })
      const w = parseWav(r.wav)
      assert.equal(w.format, bits === 32 ? 3 : 1)
      assert.equal(w.frames, length)
      for (const i of [0, 1, 500, 7999, 8000, 8001, 9000, 9999, 10000, 12000, 17999]) {
        for (const ch of [0, 1]) {
          const x = expect(i, ch)
          assert.equal(sampleAt(w, i, ch), bits === 32 ? x : quant(x, bits), `${bits}-bit frame ${i} ch ${ch}`)
        }
      }
    }
  }))

test('tempo change: anchors land on the tempo map samples and the length equals the model', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    const map = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }, { tick: 1920, bpm: 60 }], sig: [{ bar: 1, num: 4, den: 4 }] }, SR)
    const ticks = [0, 480, 960, 1440, 1920, 2400, 2880]
    const at = ticks.map((t) => map.ticksToSamples(t))
    assert.deepEqual(at.slice(0, 5), [0, 24000, 48000, 72000, 96000]) // 120 bpm for the first 4 beats
    assert.equal(at[5], 96000 + 48000) // 60 bpm after: a beat is 48000 samples
    const length = at[at.length - 1]! + 1
    const r = await render(h, 'tempo.wav', { graph: { tracks: [{ id: 't', clips: at.map(click) }] }, length })
    const w = parseWav(r.wav)
    assert.equal(w.frames, length)
    const nonzero: number[] = []
    for (let i = 0; i < w.frames; i++) if (sampleAt(w, i, 0) !== 0) nonzero.push(i)
    assert.deepEqual(nonzero, at)
  }))

test('rendering the same project twice gives byte-identical files; golden hash; 16-bit TPDF dither is seeded', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    await stream(h.svc, 1, fixture(20000))
    const g: GraphDescription = { master: 0.7, tracks: [{ id: 't', gain: 0.9, pan: 0.2, clips: [audio(1, 100, 19000, { fadeIn: 400, fadeOut: 800 }), click(5000)] }] }
    const one = await render(h, 'a.wav', { graph: g, length: 20000, bits: 24 })
    const two = await render(h, 'b.wav', { graph: g, length: 20000, bits: 24 })
    assert.equal(sha(one.wav), sha(two.wav))
    // golden: pinned from the first accepted run; a change means the mix or the quantising changed (bump deliberately, note in HANDOFF)
    assert.equal(sha(one.wav), GOLDEN_24)
    const plain = await render(h, 'p16.wav', { graph: g, length: 20000, bits: 16, dither: 'none' })
    const d1 = await render(h, 'd16a.wav', { graph: g, length: 20000, bits: 16, dither: 'tpdf' })
    const d2 = await render(h, 'd16b.wav', { graph: g, length: 20000, bits: 16, dither: 'tpdf' })
    assert.equal(sha(d1.wav), sha(d2.wav), 'dither uses a fixed seed')
    assert.notEqual(sha(d1.wav), sha(plain.wav))
    const wp = parseWav(plain.wav), wd = parseWav(d1.wav)
    let worst = 0, differing = 0
    for (let i = 0; i < wp.frames * 2; i++) {
      const dv = Math.abs(wp.data.readInt16LE(i * 2) - wd.data.readInt16LE(i * 2))
      worst = Math.max(worst, dv)
      if (dv) differing++
    }
    assert.ok(worst <= 1, `TPDF moves a sample by at most 1 LSB (was ${worst})`)
    assert.ok(differing > 1000, 'dither changes many samples')
    assert.ok(DITHER_SEED > 0)
  }))

test('real-time path (headless fixed clock, captured) equals the offline render: 0 LSB', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    await stream(h.svc, 1, fixture(30000))
    const g: GraphDescription = { master: 0.8, tracks: [{ id: 'a', gain: 0.9, pan: -0.3, clips: [audio(1, 200, 29000, { fadeIn: 1000, fadeOut: 3000 })] }, { id: 'b', pan: 0.6, clips: [click(4000), click(12345), { start: 9000, length: 6000, source: { kind: 'sine', freq: 440, amp: 0.4 } }] }] }
    const N = 32000
    await req(h.svc, { type: 'openNullDevice', sampleRate: SR, bufferFrames: 256, manual: true })
    await req(h.svc, { type: 'setGraph', graph: g })
    await req(h.svc, { type: 'transport', action: 'locate', position: 0 })
    await req(h.svc, { type: 'captureStart', frames: N })
    await req(h.svc, { type: 'transport', action: 'play' })
    await req(h.svc, { type: 'advanceNull', frames: N })
    const cap = await req(h.svc, { type: 'captureRead' })
    assert.equal(cap['frames'], N)
    await req(h.svc, { type: 'closeDevice' })
    const r = await render(h, 'rt.wav', { graph: g, length: N, bits: 32 })
    const res = h.jobs.result(r.id)!
    assert.equal(res.frames, N)
    assert.equal(String(res.floatHash), String(cap['floatHash']), 'float output identical to the real-time path')
    assert.equal(res.peak, cap['peak'])
  }))

test('3589a: built-in inserts sent in the graph play live and export: real-time capture equals the offline render; a live setInsert reaches the next export', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    await stream(h.svc, 1, fixture(30000))
    const eq = { kind: 1, bypass: false, mix: 1, params: [100, 6, 0.7, 400, 0, 1, 2500, -3, 1, 8000, 0, 0.7] }
    const comp = { kind: 4, bypass: false, mix: 1, params: [-30, 4, 5, 100, 6, 2] }
    const delay = { kind: 7, bypass: false, mix: 0.4, params: [120, 0.4, 6000, 1] }
    const reverb = { kind: 8, bypass: false, mix: 0.35, params: [0.6, 0.5, 1] }
    const g: GraphDescription = {
      master: 0.8,
      masterInserts: [comp, { kind: 5, bypass: false, mix: 1, params: [-3, 80, 0] }],
      tracks: [
        { id: 'a', gain: 0.9, pan: -0.3, clips: [audio(1, 200, 29000, { fadeIn: 1000, fadeOut: 3000 })], inserts: [eq, comp] },
        { id: 'b', pan: 0.6, clips: [click(4000), click(12345), { start: 9000, length: 6000, source: { kind: 'sine', freq: 440, amp: 0.4 } }], inserts: [{ kind: 0, bypass: false, mix: 1, params: [] }, delay, reverb] }
      ]
    }
    const N = 32000
    await req(h.svc, { type: 'openNullDevice', sampleRate: SR, bufferFrames: 256, manual: true })
    await req(h.svc, { type: 'setGraph', graph: g })
    // 3589aa: the master limiter's look-ahead delays the live mix; the export drops it (starts on the timeline sample). getPdc
    // reports it, and the live output after that many frames equals the export frame for frame.
    const pdc = await req(h.svc, { type: 'getPdc' })
    assert.equal(pdc['totalSamples'], 0, 'no track latency')
    assert.equal(pdc['masterSamples'], 72, 'master limiter look-ahead at 48 kHz')
    assert.equal(pdc['outputSamples'], 72, 'whole-mix output latency')
    await req(h.svc, { type: 'transport', action: 'locate', position: 0 })
    await req(h.svc, { type: 'transport', action: 'play' })
    await req(h.svc, { type: 'advanceNull', frames: pdc['outputSamples'] as number }) // the look-ahead: not part of the export
    await req(h.svc, { type: 'captureStart', frames: N })
    await req(h.svc, { type: 'advanceNull', frames: N })
    const cap = await req(h.svc, { type: 'captureRead' })
    assert.equal(cap['frames'], N)
    await req(h.svc, { type: 'closeDevice' })
    const r = await render(h, 'fx.wav', { graph: g, length: N, bits: 32 })
    const res = h.jobs.result(r.id)!
    assert.equal(String(res.floatHash), String(cap['floatHash']), 'float output with inserts identical to the real-time path (shifted by the master look-ahead)')
    assert.equal(res.peak, cap['peak'])
    const dry = await render(h, 'dry.wav', { graph: { ...g, masterInserts: undefined, tracks: g.tracks.map(({ inserts: _i, ...t }) => t) }, length: N, bits: 32 })
    assert.notEqual(String(h.jobs.result(dry.id)!.floatHash), String(res.floatHash), 'the inserts change the export')
    // A live setInsert (knob move) is part of what the next export mixes: same bits as a graph that carries the new value.
    await req(h.svc, { type: 'setGraph', graph: g })
    await req(h.svc, { type: 'setInsert', track: 'a', pos: 1, kind: 4, bypass: true, mix: 1, params: comp.params })
    const viaInsert = await render(h, 'knob.wav', { length: N, bits: 32 })
    const g2: GraphDescription = structuredClone(g)
    g2.tracks[0]!.inserts![1] = { ...comp, bypass: true }
    const viaGraph = await render(h, 'knob2.wav', { graph: g2, length: N, bits: 32 })
    assert.equal(String(h.jobs.result(viaInsert.id)!.floatHash), String(h.jobs.result(viaGraph.id)!.floatHash), 'setInsert reaches the offline render')
    assert.notEqual(String(h.jobs.result(viaInsert.id)!.floatHash), String(res.floatHash))
  }))

test('3589d: compressor (RMS, key high-pass), gate look-ahead and a true-peak master limiter: live equals export, PDC follows a look-ahead change', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    await stream(h.svc, 1, fixture(30000))
    const comp = { kind: 4, bypass: false, mix: 1, params: [-30, 4, 5, 100, 6, 2, 0, 80, 1] }
    const gate = { kind: 6, bypass: false, mix: 1, params: [-40, 30, 0.5, 60, 20, -60, 0, 120, 2, 3] } // look-ahead 2 ms = 96 frames
    const tpLimiter = { kind: 5, bypass: false, mix: 1, params: [-1, 80, 6, 1] } // true peak: 72 + 24 frames
    const g: GraphDescription = {
      master: 0.8,
      masterInserts: [tpLimiter],
      tracks: [
        { id: 'a', gain: 0.9, pan: -0.3, clips: [audio(1, 200, 29000, { fadeIn: 1000, fadeOut: 3000 })], inserts: [gate, comp] },
        { id: 'b', pan: 0.6, clips: [click(4000), click(12345), { start: 9000, length: 6000, source: { kind: 'sine', freq: 440, amp: 0.4 } }] }
      ]
    }
    const N = 32000
    await req(h.svc, { type: 'openNullDevice', sampleRate: SR, bufferFrames: 256, manual: true })
    await req(h.svc, { type: 'setGraph', graph: g })
    const pdc = await req(h.svc, { type: 'getPdc' })
    assert.equal(pdc['totalSamples'], 96, 'gate look-ahead 2 ms is compensated on the other tracks')
    assert.equal(pdc['masterSamples'], 96, 'true-peak master limiter: look-ahead 72 + interpolation filter 24 frames')
    await req(h.svc, { type: 'transport', action: 'locate', position: 0 })
    await req(h.svc, { type: 'transport', action: 'play' })
    await req(h.svc, { type: 'advanceNull', frames: pdc['outputSamples'] as number })
    await req(h.svc, { type: 'captureStart', frames: N })
    await req(h.svc, { type: 'advanceNull', frames: N })
    const cap = await req(h.svc, { type: 'captureRead' })
    assert.equal(cap['frames'], N)
    await req(h.svc, { type: 'closeDevice' })
    const r = await render(h, 'dyn.wav', { graph: g, length: N, bits: 32 })
    const res = h.jobs.result(r.id)!
    assert.equal(String(res.floatHash), String(cap['floatHash']), 'dynamics: offline render identical to the real-time path (shifted by the output latency)')
    assert.equal(res.peak, cap['peak'])
    // a live setInsert that changes only the gate look-ahead (2 -> 5 ms) re-plans PDC and reaches the next export
    await req(h.svc, { type: 'setGraph', graph: g })
    const moved = { ...gate, params: gate.params.map((v, i) => (i === 8 ? 5 : v)) }
    await req(h.svc, { type: 'setInsert', track: 'a', pos: 0, ...moved })
    const pdc2 = await req(h.svc, { type: 'getPdc' })
    assert.equal(pdc2['totalSamples'], 240, 'look-ahead 5 ms = 240 frames compensated')
    const viaInsert = await render(h, 'dyn-knob.wav', { length: N, bits: 32 })
    const g2: GraphDescription = structuredClone(g)
    g2.tracks[0]!.inserts![0] = moved
    const viaGraph = await render(h, 'dyn-knob2.wav', { graph: g2, length: N, bits: 32 })
    assert.equal(String(h.jobs.result(viaInsert.id)!.floatHash), String(h.jobs.result(viaGraph.id)!.floatHash), 'look-ahead setInsert reaches the offline render')
  }))

test('3589c: parametric EQ (kind 9, 29 params) plays live and exports bit-identical; a live setInsert of it reaches the next export', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    await stream(h.svc, 1, fixture(30000))
    // 6 bands boosted/cut, HP 18 dB/oct at 60 Hz, LP 48 dB/oct at 9 kHz, output -2 dB
    const peq = { kind: 9, bypass: false, mix: 1, params: [2, 90, 3, 0.7, 1, 300, -4, 1.4, 4, 1000, 0, 6, 1, 2500, 2.5, 1, 1, 6000, -2, 2, 3, 11000, 4, 0.7, 18, 60, 48, 9000, -2] }
    const g: GraphDescription = {
      master: 0.8,
      masterInserts: [{ ...peq, params: [0, 80, 0, 0.7, 1, 250, 0, 1, 1, 1000, 0, 1, 1, 2500, 0, 1, 1, 6000, 0, 1, 3, 12000, 1.5, 0.7, 12, 25, 0, 18000, 0] }],
      tracks: [
        { id: 'a', gain: 0.9, pan: -0.3, clips: [audio(1, 200, 29000, { fadeIn: 1000, fadeOut: 3000 })], inserts: [peq] },
        { id: 'b', pan: 0.6, clips: [click(4000), { start: 9000, length: 6000, source: { kind: 'sine', freq: 440, amp: 0.4 } }] }
      ]
    }
    const N = 32000
    await req(h.svc, { type: 'openNullDevice', sampleRate: SR, bufferFrames: 256, manual: true })
    await req(h.svc, { type: 'setGraph', graph: g })
    await req(h.svc, { type: 'transport', action: 'locate', position: 0 })
    await req(h.svc, { type: 'transport', action: 'play' })
    await req(h.svc, { type: 'captureStart', frames: N })
    await req(h.svc, { type: 'advanceNull', frames: N })
    const cap = await req(h.svc, { type: 'captureRead' })
    assert.equal(cap['frames'], N)
    await req(h.svc, { type: 'closeDevice' })
    const r = await render(h, 'peq.wav', { graph: g, length: N, bits: 32 })
    const res = h.jobs.result(r.id)!
    assert.equal(String(res.floatHash), String(cap['floatHash']), 'parametric EQ: offline render identical to the real-time path (256-frame device blocks)')
    assert.equal(res.peak, cap['peak'])
    const dry = await render(h, 'peq-dry.wav', { graph: { ...g, masterInserts: undefined, tracks: g.tracks.map(({ inserts: _i, ...t }) => t) }, length: N, bits: 32 })
    assert.notEqual(String(h.jobs.result(dry.id)!.floatHash), String(res.floatHash), 'the EQ changes the export')
    await req(h.svc, { type: 'setGraph', graph: g })
    const moved = { ...peq, params: peq.params.map((v, i) => (i === 14 ? -6 : v)) }
    await req(h.svc, { type: 'setInsert', track: 'a', pos: 0, ...moved })
    const viaInsert = await render(h, 'peq-knob.wav', { length: N, bits: 32 })
    const g2: GraphDescription = structuredClone(g)
    g2.tracks[0]!.inserts![0] = moved
    const viaGraph = await render(h, 'peq-knob2.wav', { graph: g2, length: N, bits: 32 })
    assert.equal(String(h.jobs.result(viaInsert.id)!.floatHash), String(h.jobs.result(viaGraph.id)!.floatHash), 'setInsert (kind 9) reaches the offline render')
  }))

/** Live (null device, 256-frame blocks, captured) and offline render of the same graph: float hashes and peaks. */
async function liveAndExport(h: Harness, name: string, g: GraphDescription, n: number) {
  await req(h.svc, { type: 'openNullDevice', sampleRate: SR, bufferFrames: 256, manual: true })
  await req(h.svc, { type: 'setGraph', graph: g })
  await req(h.svc, { type: 'transport', action: 'locate', position: 0 })
  await req(h.svc, { type: 'transport', action: 'play' })
  await req(h.svc, { type: 'captureStart', frames: n })
  await req(h.svc, { type: 'advanceNull', frames: n })
  const cap = await req(h.svc, { type: 'captureRead' })
  assert.equal(cap['frames'], n)
  await req(h.svc, { type: 'closeDevice' })
  const r = await render(h, name, { graph: g, length: n, bits: 32 })
  const res = h.jobs.result(r.id)!
  assert.equal(String(res.floatHash), String(cap['floatHash']), `${name}: offline render identical to the real-time path`)
  assert.equal(res.peak, cap['peak'])
  return { wav: parseWav(r.wav), hash: String(res.floatHash) }
}

test('tempo map (protocol 24): a synced 1/8 delay follows the project tempo live and in export (250 ms at 120 BPM, 333.33 ms at 90 BPM); synced chorus and flanger live == export', { skip, timeout: 90000 }, () =>
  withHarness(async (h) => {
    // the project path: 120 BPM, 90 BPM from beat 3 (tick 960 = 1 s), converted like the metronome clicks
    const tempo = graphTempoMap({ tempoMap: [{ tick: 0, bpm: 120 }, { tick: 960, bpm: 90 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }], sampleRate: SR })!
    assert.deepEqual(tempo, [[0, 120], [48000, 90]])
    // wet only, no feedback, damping fully open, manual time 100 ms (used only without a map), synced, note 9 = 1/8
    const delay = { kind: 7, bypass: false, mix: 1, params: [100, 0, 20000, 0, 1, 9, 0] }
    const N = 96000
    const g: GraphDescription = { master: 1, tempo, tracks: [{ id: 'c', clips: [click(12000), click(72000)], inserts: [delay] }] }
    const { wav } = await liveAndExport(h, 'sync-delay.wav', g, N)
    const peakIn = (from: number, to: number): number => {
      let at = from
      for (let i = from; i < to; i++) if (Math.abs(sampleAt(wav, i, 0)) > Math.abs(sampleAt(wav, at, 0))) at = i
      return at
    }
    const e1 = peakIn(12001, 48000), e2 = peakIn(72001, N)
    assert.ok(Math.abs(e1 - 12000 - 12000) <= 1, `echo at 120 BPM: ${((e1 - 12000) / SR * 1000).toFixed(3)} ms, wanted 250.000`)
    assert.ok(Math.abs(e2 - 72000 - 16000) <= 1, `echo at 90 BPM: ${((e2 - 72000) / SR * 1000).toFixed(3)} ms, wanted 333.333`)
    // the same graph without the map uses the manual 100 ms (never a guessed tempo)
    const { tempo: _t, ...noMap } = g
    const manual = await render(h, 'manual-delay.wav', { graph: noMap, length: 20000, bits: 32 })
    const mw = parseWav(manual.wav)
    let at = 12001
    for (let i = 12001; i < 20000; i++) if (Math.abs(sampleAt(mw, i, 0)) > Math.abs(sampleAt(mw, at, 0))) at = i
    assert.ok(Math.abs(at - 12000 - 4800) <= 1, `no map: manual time (echo after ${at - 12000} samples)`)

    await stream(h.svc, 1, fixture(30000))
    const src = { id: 'a', gain: 0.9, clips: [audio(1, 200, 29000, { fadeIn: 1000, fadeOut: 3000 })] }
    const chorus = { kind: 12, bypass: false, mix: 0.5, params: [0.8, 3, 15, 3, 1, 1, 6] } // synced, 1/4 per LFO cycle
    const flanger = { kind: 13, bypass: false, mix: 0.5, params: [0.25, 2, 1, 0.6, 0.5, 1, 3] } // synced, 1/2 per LFO cycle
    const M = 32000
    const tm: GraphDescription['tempo'] = [[0, 120], [16000, 90]]
    const ch = await liveAndExport(h, 'sync-chorus.wav', { master: 0.8, tempo: tm, tracks: [{ ...src, inserts: [chorus] }] }, M)
    const fl = await liveAndExport(h, 'sync-flanger.wav', { master: 0.8, tempo: tm, tracks: [{ ...src, inserts: [flanger] }] }, M)
    const chManual = await render(h, 'manual-chorus.wav', { graph: { master: 0.8, tracks: [{ ...src, inserts: [chorus] }] }, length: M, bits: 32 })
    assert.notEqual(String(h.jobs.result(chManual.id)!.floatHash), ch.hash, 'the tempo map changes the synced chorus')
    assert.notEqual(ch.hash, fl.hash)
  }))

// Each case in its own service: a live chain keeps its state (tails, glides) across graph swaps on the same track, an export
// starts clean. The live capture starts after the output latency (PDC total), as in the 3589d test.
for (const [name, inserts, latency] of [
  ['saturation 1x tube + tone + utility', [{ kind: 10, bypass: false, mix: 1, params: [2, 18, 3, -4, 1, 1] }, { kind: 11, bypass: false, mix: 1, params: [-2, 25, 150, 0, 1, 0, 1, 1] }], 0],
  ['saturation 2x soft', [{ kind: 10, bypass: false, mix: 1, params: [0, 18, 0, 0, 1, 2] }], 43],
  ['saturation 4x tube + tone + utility', [{ kind: 10, bypass: false, mix: 1, params: [2, 18, 3, -4, 1, 4] }, { kind: 11, bypass: false, mix: 1, params: [-2, 25, 150, 0, 1, 0, 1, 1] }], 50]
] as const)
  test(`saturation (10) / utility (11), protocol 25: ${name}: PDC ${latency} frames, live == export`, { skip, timeout: 60000 }, () =>
    withHarness(async (h) => {
      await stream(h.svc, 1, fixture(30000))
      const g: GraphDescription = {
        master: 0.8,
        tracks: [
          { id: 'a', gain: 0.9, clips: [audio(1, 200, 29000, { fadeIn: 1000, fadeOut: 3000 })], inserts: inserts.map((x) => ({ ...x, params: [...x.params] })) },
          { id: 'b', pan: 0.6, clips: [click(4000), { start: 9000, length: 6000, source: { kind: 'sine', freq: 440, amp: 0.4 } }] }
        ]
      }
      const N = 32000
      await req(h.svc, { type: 'openNullDevice', sampleRate: SR, bufferFrames: 256, manual: true })
      await req(h.svc, { type: 'setGraph', graph: g })
      const pdc = await req(h.svc, { type: 'getPdc' })
      assert.equal(pdc['totalSamples'], latency, 'the oversampling latency is compensated on the other tracks')
      await req(h.svc, { type: 'transport', action: 'locate', position: 0 })
      await req(h.svc, { type: 'transport', action: 'play' })
      if ((pdc['outputSamples'] as number) > 0) await req(h.svc, { type: 'advanceNull', frames: pdc['outputSamples'] as number })
      await req(h.svc, { type: 'captureStart', frames: N })
      await req(h.svc, { type: 'advanceNull', frames: N })
      const cap = await req(h.svc, { type: 'captureRead' })
      assert.equal(cap['frames'], N)
      await req(h.svc, { type: 'closeDevice' })
      const r = await render(h, 'sat-util.wav', { graph: g, length: N, bits: 32 })
      const res = h.jobs.result(r.id)!
      assert.equal(String(res.floatHash), String(cap['floatHash']), 'offline render identical to the real-time path (shifted by the output latency)')
      assert.equal(res.peak, cap['peak'])
      const dry = await render(h, 'dry.wav', { graph: { ...g, tracks: g.tracks.map((t) => ({ ...t, inserts: [] })) }, length: N, bits: 32 })
      assert.notEqual(String(h.jobs.result(dry.id)!.floatHash), String(res.floatHash), 'the inserts change the output')
    }))

test('DAW-D16b: the product real-time bounce (bounceArm/bounceRead, mid-timeline range) writes the same file as the offline render; a locate inside the range breaks it and leaves nothing', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    await stream(h.svc, 1, fixture(30000))
    const g: GraphDescription = { master: 0.8, tracks: [{ id: 'a', gain: 0.9, pan: -0.3, clips: [audio(1, 200, 29000, { fadeIn: 1000, fadeOut: 3000 })] }, { id: 'b', pan: 0.6, clips: [click(4000), click(12345), { start: 9000, length: 6000, source: { kind: 'sine', freq: 440, amp: 0.4 } }] }] }
    const START = 1234, N = 25000
    const off = await render(h, 'off.wav', { graph: g, start: START, length: N, bits: 32 })
    await req(h.svc, { type: 'openNullDevice', sampleRate: SR, bufferFrames: 256, manual: true })
    const transport = (a: { action: string; position?: number; atSample?: number }) => h.svc.request({ type: 'transport', ...a } as never) as never
    const base = realtimeCapture({ transport, request: (r) => h.svc.request(r) as never, instruments: null, section: emptyMusicSection(SR), startSample: START, lengthSamples: N, latency: 0 })
    // Manual null clock: the whole range plays at once (into the ring), then the job drains it.
    const rt = { ...base, pollMs: 1, start: async () => { const s = await base.start(); if (s.ok) await req(h.svc, { type: 'advanceNull', frames: N + 700 }); return s } }
    const file = path.join(h.dir, 'rt.wav')
    const p = { ...params(h, 'rt.wav', { start: START, length: N, bits: 32 }), realtime: rt }
    const a = h.jobs.add(p)
    assert.ok(a.ok)
    await h.jobs.idle()
    const job = h.jobs.list().find((j) => j.id === (a as { id: string }).id)!
    assert.equal(job.status, 'done', job.error ?? '')
    assert.equal(sha(fs.readFileSync(file)), sha(off.wav), 'real-time bounce file is byte-identical to the offline render')
    assert.ok(Math.abs(h.jobs.result(job.id)!.peak - h.jobs.result(off.id)!.peak) < 1e-12, 'same peak (the service prints 15 digits)')
    const after = await req(h.svc, { type: 'bounceRead', frames: 16 })
    assert.equal(after['armed'], false, 'disarmed after the job')
    // A locate inside the range while capturing: the capture is broken, the job fails, no file.
    const broken = { ...base, pollMs: 1, start: async () => {
      const s = await base.start()
      if (s.ok) { await req(h.svc, { type: 'advanceNull', frames: 5000 }); await req(h.svc, { type: 'transport', action: 'locate', position: START + 100 }); await req(h.svc, { type: 'advanceNull', frames: 5000 }) }
      return s
    } }
    const b = h.jobs.add({ ...params(h, 'rt2.wav', { start: START, length: N, bits: 32 }), realtime: broken })
    assert.ok(b.ok)
    await h.jobs.idle()
    const jb = h.jobs.list().find((j) => j.id === (b as { id: string }).id)!
    assert.equal(jb.status, 'failed')
    assert.match(jb.error ?? '', /interrupted/)
    assert.equal(fs.existsSync(path.join(h.dir, 'rt2.wav')) || fs.existsSync(path.join(h.dir, 'rt2.wav.part')), false)
    await req(h.svc, { type: 'closeDevice' })
  }))

test('3436e: a comped section (sectionToGraph, two WAV-like takes) plays in real time and renders offline to the same bits', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    const a = fixture(12000), b = fixture(12000, 7000)
    await stream(h.svc, 1, a)
    await stream(h.svc, 2, b)
    const mk = (id: string): MusicSource => ({ id, ref: `C:\\${id}.wav`, name: `${id}.wav`, duration: 0.25, channels: 2, sampleRate: SR })
    let sec: unknown
    const run = (cmd: MusicCommand): void => {
      const r = applyMusicCommand(sec, cmd)
      assert.ok(r.ok, r.ok ? '' : r.reason)
      if (r.ok) sec = r.section
    }
    run({ op: 'addTrack', id: 't1', name: 'Audio 1' })
    run({ op: 'addClip', trackId: 't1', source: mk('s1'), clip: { id: 'c1', media: { kind: 'music', id: 's1' }, length: 12000, start: 0 } })
    run({ op: 'addClip', trackId: 't1', source: mk('s2'), clip: { id: 'c2', media: { kind: 'music', id: 's2' }, length: 12000, start: 12000 } })
    run({ op: 'addTakes', trackId: 't1', laneId: 'l1', takes: [{ id: 'A', sourceId: 's1', start: 0, length: 12000 }, { id: 'B', sourceId: 's2', start: 0, length: 12000 }] })
    run({ op: 'setComp', trackId: 't1', id: 'comp1', picks: [{ takeId: 'A', start: 0, end: 6000 }, { takeId: 'B', start: 6000, end: 12000 }], fadeLength: 960, fadeCurve: 'equalPower' })
    const read = readMusic(sec)
    assert.equal(read.status, 'ok')
    if (read.status !== 'ok') return
    const handles: Record<string, number> = { 'music:s1': 1, 'music:s2': 2 }
    const checked = sectionToGraph(read.section, (k) => handles[k])
    assert.ok(checked.ok)
    if (!checked.ok) return
    const g = checked.value
    assert.deepEqual(g.tracks[0]!.clips!.map((c) => c.id), ['comp1:0', 'comp1:1'], 'the comp replaces the track clips')
    const N = 12500
    await req(h.svc, { type: 'openNullDevice', sampleRate: SR, bufferFrames: 256, manual: true })
    await req(h.svc, { type: 'setGraph', graph: g })
    await req(h.svc, { type: 'transport', action: 'locate', position: 0 })
    await req(h.svc, { type: 'captureStart', frames: N })
    await req(h.svc, { type: 'transport', action: 'play' })
    await req(h.svc, { type: 'advanceNull', frames: N })
    const cap = await req(h.svc, { type: 'captureRead' })
    assert.equal(cap['frames'], N)
    await req(h.svc, { type: 'closeDevice' })
    const r = await render(h, 'comp.wav', { graph: g, length: N, bits: 32 })
    const res = h.jobs.result(r.id)!
    assert.equal(String(res.floatHash), String(cap['floatHash']), 'comp: offline render equals the real-time capture')
    assert.ok(Number(res.peak) > 0.1, 'the comp is audible')
    const again = await render(h, 'comp2.wav', { graph: g, length: N, bits: 32 })
    assert.equal(sha(again.wav), sha(r.wav), 'comp render is deterministic')
    // outside the crossfade window (5520..6480) the comp equals plain take A (before) and plain take B (after), bit for bit
    const ref = await render(h, 'ref.wav', { graph: { master: g.master, tracks: [{ id: g.tracks[0]!.id, gain: g.tracks[0]!.gain, pan: g.tracks[0]!.pan, clips: [audio(1, 0, 5000), audio(2, 7000, 5000, { offset: 7000 })] }] }, length: N, bits: 32 })
    const w = parseWav(r.wav), wr = parseWav(ref.wav)
    let compared = 0
    for (const [from, to] of [[0, 5000], [7000, 12000]] as const) {
      for (let i = from; i < to; i++) for (const ch of [0, 1]) {
        assert.equal(sampleAt(w, i, ch), sampleAt(wr, i, ch), `frame ${i} ch ${ch}`)
        compared++
      }
    }
    assert.equal(compared, 20000)
    let inWindow = 0
    for (let i = 5520; i < 6480; i++) if (sampleAt(w, i, 0) !== sampleAt(wr, i, 0)) inWindow++
    assert.ok(inWindow > 400, 'the crossfade window differs from the plain takes')
  }))

test('DAW-CARRY-4b: a protected comp render is MMENC2, decrypts to exactly the plain comp WAV, and no plaintext file ever appears', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    await stream(h.svc, 1, fixture(12000))
    await stream(h.svc, 2, fixture(12000, 7000))
    const mk = (id: string): MusicSource => ({ id, ref: `C:\\${id}.wav`, name: `${id}.wav`, duration: 0.25, channels: 2, sampleRate: SR })
    let sec: unknown
    const run = (cmd: MusicCommand): void => {
      const r = applyMusicCommand(sec, cmd)
      assert.ok(r.ok, r.ok ? '' : r.reason)
      if (r.ok) sec = r.section
    }
    run({ op: 'addTrack', id: 't1', name: 'Audio 1' })
    run({ op: 'addClip', trackId: 't1', source: mk('s1'), clip: { id: 'c1', media: { kind: 'music', id: 's1' }, length: 12000, start: 0 } })
    run({ op: 'addClip', trackId: 't1', source: mk('s2'), clip: { id: 'c2', media: { kind: 'music', id: 's2' }, length: 12000, start: 12000 } })
    run({ op: 'addTakes', trackId: 't1', laneId: 'l1', takes: [{ id: 'A', sourceId: 's1', start: 0, length: 12000 }, { id: 'B', sourceId: 's2', start: 0, length: 12000 }] })
    run({ op: 'setComp', trackId: 't1', id: 'comp1', picks: [{ takeId: 'A', start: 0, end: 6000 }, { takeId: 'B', start: 6000, end: 12000 }], fadeLength: 960, fadeCurve: 'equalPower' })
    const read = readMusic(sec)
    assert.equal(read.status, 'ok')
    if (read.status !== 'ok') return
    const handles: Record<string, number> = { 'music:s1': 1, 'music:s2': 2 }
    const checked = sectionToGraph(read.section, (k) => handles[k])
    assert.ok(checked.ok)
    if (!checked.ok) return
    const g = checked.value
    assert.deepEqual(g.tracks[0]!.clips!.map((c) => c.id), ['comp1:0', 'comp1:1'])
    const plain = await render(h, 'plain.wav', { graph: g, length: 12500, bits: 32 })
    assert.ok(Number(h.jobs.result(plain.id)!.peak) > 0.1, 'the comp is audible')
    const key = Buffer.alloc(32, 5)
    const domain = Buffer.alloc(16, 3)
    const target = path.join(h.dir, 'comp-secret.wav')
    const seen = new Set<string>()
    const watch = setInterval(() => fs.readdirSync(h.dir).forEach((n) => seen.add(n)), 2)
    const r = h.jobs.add(params(h, 'comp-secret.wav', { graph: g, length: 12500, bits: 32, sink: () => encryptedSink(target, key, domain) }))
    assert.ok(r.ok)
    await h.jobs.idle()
    clearInterval(watch)
    fs.readdirSync(h.dir).forEach((n) => seen.add(n))
    assert.equal(h.jobs.list().find((j) => j.id === (r as { id: string }).id)!.status, 'done')
    const enc = fs.readFileSync(target)
    assert.equal(enc.toString('latin1', 0, 6), 'MMENC2')
    assert.equal(enc.includes(Buffer.from('RIFF')), false, 'no plaintext header in the encrypted comp')
    assert.deepEqual(decryptChunked(key, enc), plain.wav, 'decrypted protected comp = plain comp render')
    assert.deepEqual([...seen].filter((n) => !['plain.wav', 'comp-secret.wav', 'comp-secret.wav.part'].includes(n)), [], 'no plaintext temp file')
  }))

test('CARRY-4: deriveAudio with the real engine: reverse is the exact time reverse, consolidate/bounce equal the plan render, encrypted output decrypts to the same WAV with no plaintext leftovers', { skip, timeout: 90000 }, () =>
  withHarness(async (h) => {
    await stream(h.svc, 1, fixture(9000))
    await stream(h.svc, 2, fixture(7000, 3000))
    const mk = (id: string, d: number): MusicSource => ({ id, ref: `C:\\${id}.wav`, name: `${id}.wav`, duration: d, channels: 2, sampleRate: SR })
    let sec: unknown
    const run = (cmd: MusicCommand): void => {
      const r = applyMusicCommand(sec, cmd)
      assert.ok(r.ok, r.ok ? '' : r.reason)
      if (r.ok) sec = r.section
    }
    run({ op: 'addTrack', id: 't1', name: 'Audio 1' })
    run({ op: 'addClip', trackId: 't1', source: mk('s1', 9000 / SR), clip: { id: 'c1', media: { kind: 'music', id: 's1' }, length: 9000, start: 0, gainDb: -6, fadeIn: 500 } })
    run({ op: 'addClip', trackId: 't1', source: mk('s2', 7000 / SR), clip: { id: 'c2', media: { kind: 'music', id: 's2' }, length: 7000, start: 8000 } })
    const read = readMusic(sec)
    assert.equal(read.status, 'ok')
    if (read.status !== 'ok') return
    const handles: Record<string, number> = { 'music:s1': 1, 'music:s2': 2 }
    const outDir = path.join(h.dir, 'out')
    fs.mkdirSync(outDir)
    let n = 0
    const newId = (): string => `id${n++}`
    const key = Buffer.alloc(32, 5)
    const domain = Buffer.alloc(16, 8)
    for (const [op, ids] of [['reverse', ['c1']], ['consolidate', ['c1', 'c2']], ['bounce', ['c1', 'c2']]] as const) {
      const planned = planDerived(read.section, op, ids)
      assert.ok(planned.ok, planned.ok ? '' : planned.reason)
      if (!planned.ok) return
      const { plan } = planned
      const g = sectionToGraph(plan.renderSection, (k) => handles[k])
      assert.ok(g.ok)
      if (!g.ok) return
      const prepare = async (): Promise<MediaPrep> => { await req(h.svc, { type: 'setGraph', graph: g.value }); return ok() }
      // the reference: the same plan section rendered straight to a file at 32-bit float
      const ref = parseWav((await render(h, `ref-${op}.wav`, { graph: g.value, start: plan.startSample, length: plan.lengthSamples, bits: 32 })).wav)
      const made = await deriveAudio({ plan, jobs: h.jobs, dest: plainDest(outDir), newId, prepare })
      assert.ok(made.ok, made.ok ? '' : made.error)
      if (!made.ok) return
      const out = parseWav(fs.readFileSync(made.made.source.ref))
      assert.equal(out.frames, plan.lengthSamples, `${op}: length`)
      assert.equal(made.made.source.contentHash, sha(fs.readFileSync(made.made.source.ref)), `${op}: hash names the bytes`)
      let nonZero = 0
      for (let i = 0; i < out.frames; i++) for (const ch of [0, 1]) {
        const expect = sampleAt(ref, op === 'reverse' ? out.frames - 1 - i : i, ch)
        assert.equal(sampleAt(out, i, ch), expect, `${op}: frame ${i} ch ${ch}`)
        if (expect !== 0) nonZero++
      }
      assert.ok(nonZero > out.frames, `${op}: audible`)
      // encrypted destination: MMENC2, decrypts to the same bytes, only that file exists
      const encDir = path.join(h.dir, `enc-${op}`)
      fs.mkdirSync(encDir)
      const enc = await deriveAudio({ plan, jobs: h.jobs, dest: encryptedDest(encDir, domain, () => key), newId, prepare })
      assert.ok(enc.ok, enc.ok ? '' : enc.error)
      if (!enc.ok) return
      const bytes = fs.readFileSync(enc.made.source.ref)
      assert.equal(bytes.toString('latin1', 0, 6), 'MMENC2')
      assert.equal(bytes.includes(Buffer.from('RIFF')), false)
      assert.deepEqual(decryptChunked(key, bytes), fs.readFileSync(made.made.source.ref), `${op}: encrypted = plain bytes`)
      assert.deepEqual(fs.readdirSync(encDir), [path.basename(enc.made.source.ref)], `${op}: no plaintext leftovers`)
    }
    // the originals were never touched: still two clips on the track, sources unchanged
    assert.equal(read.section.tracks[0]!.clips!.length, 2)
  }))

test('cancel stops promptly, deletes the partial file and leaves nothing under the final name', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    const long = SR * 3600 // one hour of silence-ish dc: far longer than the test waits
    const g: GraphDescription = { tracks: [{ id: 't', clips: [{ start: 0, length: long, source: { kind: 'dc', amp: 0.1 } }] }] }
    const p = params(h, 'cancel.wav', { graph: g, length: long })
    const r = h.jobs.add(p)
    assert.ok(r.ok)
    const id = (r as { id: string }).id
    for (let i = 0; i < 400 && !(h.jobs.list().find((j) => j.id === id)?.running && fs.existsSync(`${p.file}.part`)); i++) await sleep(10)
    assert.ok(fs.existsSync(`${p.file}.part`), 'the partial file exists while rendering')
    const t0 = Date.now()
    h.jobs.cancel(id)
    await h.jobs.idle()
    assert.ok(Date.now() - t0 < 3000, 'cancel is prompt')
    assert.equal(h.jobs.list().find((j) => j.id === id)!.status, 'cancelled')
    assert.deepEqual(fs.readdirSync(h.dir), [], 'no partial and no final file')
    assert.ok((await h.svc.request({ type: 'ping' })).ok, 'service still healthy')
    assert.equal((await h.svc.request({ type: 'renderPull', frames: 10 })).ok, false, 'the session is gone')
  }))

test('service crash mid-render: the job fails with a clear message, no file is left, retry works', { skip, timeout: 90000 }, () =>
  withHarness(async (h) => {
    const long = SR * 3600
    const g: GraphDescription = { tracks: [{ id: 't', clips: [{ start: 0, length: long, source: { kind: 'dc', amp: 0.1 } }] }] }
    const p = params(h, 'crash.wav', { graph: g, length: long })
    const r = h.jobs.add(p)
    assert.ok(r.ok)
    const id = (r as { id: string }).id
    for (let i = 0; i < 400 && !(h.jobs.list().find((j) => j.id === id)?.running && fs.existsSync(`${p.file}.part`)); i++) await sleep(10)
    process.kill(h.svc.pid!)
    await h.jobs.idle()
    const s = h.jobs.list().find((j) => j.id === id)!
    assert.equal(s.status, 'failed')
    assert.match(String(s.error), /audio engine stopped|not available/i)
    assert.deepEqual(fs.readdirSync(h.dir), [], 'nothing left behind')
    // retry: the supervisor restarts the service; shrink the job by retrying a short one with the same name
    for (let i = 0; i < 300 && h.svc.status !== 'ready'; i++) await sleep(50)
    assert.equal(h.svc.status, 'ready')
    const again = await render(h, 'crash.wav', { graph: g, length: 4800 })
    assert.equal(parseWav(again.wav).frames, 4800)
  }))

test('a render with media that could not be loaded is refused, never written with gaps; retry runs again', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    let attempts = 0
    const p = params(h, 'gaps.wav', { length: 1000, prepare: async () => (++attempts === 1 ? { ok: true, missing: ['project:x'], failed: [{ key: 'music:y', error: 'The file can’t be found.' }] } : { ok: true, missing: [], failed: [] }) })
    const r = h.jobs.add(p)
    assert.ok(r.ok)
    const id = (r as { id: string }).id
    await h.jobs.idle()
    const s = h.jobs.list().find((j) => j.id === id)!
    assert.equal(s.status, 'failed')
    assert.match(String(s.error), /2 audio files could not be loaded/)
    assert.deepEqual(fs.readdirSync(h.dir), [])
    await req(h.svc, { type: 'setGraph', graph: { tracks: [{ id: 't', clips: [click(0)] }] } })
    h.jobs.retry(id)
    await h.jobs.idle()
    assert.equal(h.jobs.list().find((j) => j.id === id)!.status, 'done')
    assert.equal(parseWav(fs.readFileSync(p.file)).frames, 1000)
  }))

test('protected destination: encrypted file, decrypts to the same WAV, no plaintext temp anywhere in the folder', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    await stream(h.svc, 1, fixture(12000))
    const g: GraphDescription = { tracks: [{ id: 't', clips: [audio(1, 0, 12000, { fadeOut: 500 })] }] }
    const plain = await render(h, 'plain.wav', { graph: g, length: 12000 })
    const key = Buffer.alloc(32, 7)
    const domain = Buffer.alloc(16, 9)
    const target = path.join(h.dir, 'secret.wav')
    const seen = new Set<string>()
    const watch = setInterval(() => fs.readdirSync(h.dir).forEach((n) => seen.add(n)), 2)
    const p = params(h, 'secret.wav', { graph: g, length: 12000, sink: () => encryptedSink(target, key, domain) })
    const r = h.jobs.add(p)
    assert.ok(r.ok)
    await h.jobs.idle()
    clearInterval(watch)
    fs.readdirSync(h.dir).forEach((n) => seen.add(n))
    assert.equal(h.jobs.list().find((j) => j.id === (r as { id: string }).id)!.status, 'done')
    const enc = fs.readFileSync(target)
    assert.equal(enc.toString('latin1', 0, 6), 'MMENC2')
    assert.equal(enc.includes(Buffer.from('RIFF')), false, 'no plaintext header in the encrypted file')
    assert.deepEqual(decryptChunked(key, enc), plain.wav)
    assert.deepEqual([...seen].filter((n) => n !== 'plain.wav' && n !== 'secret.wav' && n !== 'secret.wav.part'), [], 'only the encrypted file (and its .part while writing) ever existed')
    assert.deepEqual(fs.readdirSync(h.dir).sort(), ['plain.wav', 'secret.wav'])
  }))

test('a second render of the same file is refused while one is queued; bad service arguments are refused', { skip, timeout: 60000 }, () =>
  withHarness(async (h) => {
    const long = SR * 3600
    const g: GraphDescription = { tracks: [{ id: 't', clips: [{ start: 0, length: long, source: { kind: 'dc', amp: 0.1 } }] }] }
    const p = params(h, 'dup.wav', { graph: g, length: long })
    const first = h.jobs.add(p)
    assert.ok(first.ok)
    assert.equal(h.jobs.add(p).ok, false)
    h.jobs.cancel((first as { id: string }).id)
    await h.jobs.idle()
    assert.equal((await h.svc.request({ type: 'renderPull', frames: 5000 })).ok, false)
    assert.equal((await h.svc.request({ type: 'renderOffline', sampleRate: SR, startSample: 0, lengthSamples: 10, format: 'wav', bitDepth: 24, dither: 'none', seed: 1, events: [] })).ok, false)
  }))

// DAW-D16c cp2: Freeze with the real offline instrument path, save/reopen, Unfreeze.
test('D16c: freeze renders a MIDI instrument track with the real engine (non-silent WAV), survives save/reopen, and Unfreeze restores the exact section', { skip, timeout: 90000 }, () =>
  withHarness(async (h) => {
    let sec: unknown = emptyMusicSection(SR)
    const run = (cmd: MusicCommand): void => {
      const r = applyMusicCommand(sec, cmd)
      assert.ok(r.ok, r.ok ? '' : r.reason)
      if (r.ok) sec = r.section
    }
    const s0 = sec as { tracks: unknown[]; midi?: unknown }
    s0.tracks = [{ id: 'i1', type: 'instrument', name: 'Keys', gainDb: 0, pan: 0, mute: false, solo: false, instrument: { preset: 'pad' } }]
    s0.midi = { formatVersion: 1, clips: [{ id: 'c1', trackId: 'i1', startTick: 0, lengthTicks: 1920, events: [], notes: [
      { id: 'n1', tick: 0, duration: 480, channel: 0, pitch: 60, velocity: 100 },
      { id: 'n2', tick: 480, duration: 480, channel: 0, pitch: 67, velocity: 90 }
    ] }] }
    const before = JSON.stringify(sec)
    const read = readMusic(sec)
    assert.equal(read.status, 'ok')
    if (read.status !== 'ok') return
    const planned = planInstrumentBounce(read.section, 'i1', { freeze: true })
    assert.ok(planned.ok, planned.ok ? '' : planned.reason)
    if (!planned.ok) return
    const { plan } = planned
    const g = sectionToGraph(plan.renderSection, () => undefined)
    assert.ok(g.ok)
    if (!g.ok) return
    const outDir = path.join(h.dir, 'out')
    fs.mkdirSync(outDir)
    const prepare = async (): Promise<MediaPrep> => { await req(h.svc, { type: 'setGraph', graph: g.value }); return ok() }
    const made = await deriveAudio({ plan, jobs: h.jobs, dest: plainDest(outDir), newId: () => 'frozen1', prepare })
    assert.ok(made.ok, made.ok ? '' : made.error)
    if (!made.ok) return
    const wav = parseWav(fs.readFileSync(made.made.source.ref))
    assert.equal(wav.frames, plan.lengthSamples, 'length equals the plan')
    let peak = 0
    for (let i = 0; i < wav.frames; i++) for (const c of [0, 1]) peak = Math.max(peak, Math.abs(sampleAt(wav, i, c)))
    assert.ok(peak > 1e-4, `the bounced WAV is not silent (peak ${peak})`)
    // Freeze, then save and reopen (JSON round trip through readMusic).
    const cmd = derivedCommands(read.section, plan, made.made)
    assert.ok('op' in cmd, 'reason' in cmd ? cmd.reason : '')
    if (!('op' in cmd)) return
    for (const c of cmd.op === 'batch' ? cmd.commands : [cmd]) run(c)
    const reopened = readMusic(JSON.parse(JSON.stringify(sec)))
    assert.equal(reopened.status, 'ok')
    if (reopened.status !== 'ok') return
    const t = reopened.section.tracks.find((x) => x.id === 'i1')!
    assert.ok(t.frozen && t.mute, 'frozen and muted after reopen')
    const un = unfreezeCommands(reopened.section, 'i1')
    assert.ok('op' in un, 'reason' in un ? un.reason : '')
    if (!('op' in un)) return
    sec = reopened.section
    for (const c of un.op === 'batch' ? un.commands : [un]) run(c)
    const after = readMusic(sec)
    assert.equal(after.status, 'ok')
    if (after.status !== 'ok') return
    const orig = readMusic(JSON.parse(before))
    assert.equal(orig.status, 'ok')
    if (orig.status !== 'ok') return
    assert.deepEqual(after.section.tracks, orig.section.tracks, 'tracks are exactly the pre-freeze tracks')
    assert.deepEqual(after.section.midi, orig.section.midi, 'MIDI is exactly the pre-freeze MIDI')
  }))

const GOLDEN_24 ='820793fb351ead7bcc4f8c8d1f7f9fe8d0ae200fc10af7bce6a7f554bdfdb89a'
