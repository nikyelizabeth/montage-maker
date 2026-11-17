import { test } from 'node:test'
import assert from 'node:assert/strict'
import { convolve, deconvolve, levelVerdict, makeSweep, onsetFrame, peakDb, sweepFrames, sweepSample, sweepSpecProblem, type SweepSpec } from '../src/shared/music/spaceMeasure'

const SR = 48000
const spec: SweepSpec = { startHz: 20, endHz: 20000, seconds: 2, sampleRate: SR, level: 0.5 }

/** Deterministic noise (no Math.random: results must repeat). */
function lcg(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 2 ** 31 - 1
  }
}

/** A synthetic room: latency, direct sound, two reflections and a decaying diffuse tail, smoothed by an 8-tap Hann pulse. */
function syntheticRoom(latency: number, frames: number): Float32Array {
  const raw = new Float32Array(frames)
  const rnd = lcg(7)
  raw[latency] = 0.8
  raw[latency + 480] = -0.35
  raw[latency + 1100] = 0.22
  const rt60 = 0.4 * SR
  for (let i = latency + 1400; i < frames; i++) raw[i] = 0.05 * rnd() * Math.pow(10, (-3 * (i - latency)) / rt60)
  const pulse = Array.from({ length: 8 }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 1)) / 9))
  return convolve(raw, pulse).subarray(0, frames)
}

const errDb = (got: ArrayLike<number>, want: ArrayLike<number>): number => {
  let e = 0, w = 0
  for (let i = 0; i < want.length; i++) {
    const d = got[i]! - want[i]!
    e += d * d
    w += want[i]! * want[i]!
  }
  return 10 * Math.log10(e / w)
}

test('sweep: length, fades and level follow the spec', () => {
  const x = makeSweep(spec)
  assert.equal(x.length, sweepFrames(spec))
  assert.equal(x[0], 0)
  assert.ok(Math.abs(x[x.length - 1]!) < 1e-6)
  assert.ok(Math.abs(peakDb(x) - 20 * Math.log10(0.5)) < 0.05)
  assert.equal(x[1234], Math.fround(sweepSample(spec, 1234)))
})

test('sweep spec: bad input is refused with a reason', () => {
  assert.equal(sweepSpecProblem(spec), null)
  assert.match(sweepSpecProblem({ ...spec, endHz: 30000 }) ?? '', /end frequency/)
  assert.match(sweepSpecProblem({ ...spec, seconds: 0.2 }) ?? '', /1 to 30/)
  assert.match(sweepSpecProblem({ ...spec, startHz: Number.NaN }) ?? '', /start frequency/)
  assert.match(sweepSpecProblem({ ...spec, level: 2 }) ?? '', /level/)
  assert.match(sweepSpecProblem({ ...spec, sampleRate: 1000 }) ?? '', /sample rate/)
})

test('deconvolution recovers a synthetic room within -30 dB, latency included', () => {
  const latency = 357
  const irFrames = Math.round(0.6 * SR)
  const room = syntheticRoom(latency, irFrames)
  const sweep = makeSweep(spec)
  const rec = convolve(sweep, room)
  // Background noise at about -80 dBFS.
  const rnd = lcg(99)
  for (let i = 0; i < rec.length; i++) rec[i] = rec[i]! + 1e-4 * rnd()
  const ir = deconvolve(sweep, rec, irFrames)
  assert.equal(ir.length, irFrames)
  const err = errDb(ir, room)
  assert.ok(err < -30, `error ${err.toFixed(1)} dB`)
  // The direct sound sits where the latency put it (the Hann pulse peaks 4 frames after the tap).
  const on = onsetFrame(ir)
  assert.ok(on >= latency && on <= latency + 8, `onset ${on}`)
})

test('deconvolution of silence is silence; onset of silence is -1', () => {
  const sweep = makeSweep(spec)
  const ir = deconvolve(sweep, new Float32Array(sweep.length + 1000), 4800)
  assert.equal(peakDb(ir), -Infinity)
  assert.equal(onsetFrame(ir), -1)
})

// The controller: asks the service for the sweep, reassembles the chunked recording, deconvolves and trims the latency.
type Req = Record<string, unknown> & { type: string }
function sweepService(room: Float32Array | null, rate = SR) {
  const sent: Req[] = []
  let rec = new Float32Array(0)
  const script = (r: Req): { ok: true; result: Record<string, unknown> } | { ok: false; error: string } => {
    if (r.type === 'openDevice') return { ok: true, result: { state: 'open', backend: r['backend'], outputId: r['outputId'], inputId: r['inputId'], sampleRate: r['sampleRate'], bufferFrames: r['bufferFrames'], xruns: 0 } }
    if (r.type !== 'measureSweep') return { ok: false, error: 'unexpected' }
    if (r['offset'] === undefined) {
      const s: SweepSpec = { startHz: r['startHz'] as number, endHz: r['endHz'] as number, seconds: r['seconds'] as number, level: r['level'] as number, sampleRate: rate }
      const sweep = makeSweep(s)
      const total = sweep.length + Math.round((r['tailSeconds'] as number) * rate)
      rec = new Float32Array(total)
      if (room) rec.set(convolve(sweep, room).subarray(0, total))
    }
    const off = (r['offset'] as number | undefined) ?? 0
    const n = Math.min(8000, rec.length - off)
    return { ok: true, result: { frames: rec.length, sampleRate: rate, offset: off, count: n, data: Buffer.from(rec.buffer, off * 4, n * 4).toString('base64') } }
  }
  return { sent, svc: { status: 'ready' as const, ensureStarted: async () => true, request: async (r: unknown) => { sent.push(r as Req); return script(r as Req) } } }
}
const device = { backend: 'wasapi-shared', outputId: 'Speakers', inputId: 'Mic', sampleRate: SR, bufferFrames: 256 } as const

test('controller: a measured room comes back as an IR with the latency trimmed off', async () => {
  const { DeviceController } = await import('../src/main/audioDevices')
  const latency = 500
  // Scaled so the recording peaks below full scale (the diffuse tail has a large gain at low frequencies).
  const room = syntheticRoom(latency, Math.round(0.5 * SR)).map((v) => v * 0.05)
  const { svc, sent } = sweepService(room)
  const ctl = new DeviceController(svc as never, 'fake')
  assert.equal((await ctl.open(device as never)).ok, true)
  const r = await ctl.measureSpace({ seconds: 2, tailSeconds: 1 })
  assert.equal(r.ok, true, JSON.stringify(r))
  if (!r.ok || !r.value.ir) return
  assert.equal(r.value.level, 'ok')
  // Onset is the first sample within 20 dB of the peak; 1 ms (48 frames) before it is kept.
  assert.ok(r.value.latencyFrames >= latency - 48 && r.value.latencyFrames <= latency, `latency ${r.value.latencyFrames}`)
  const want = room.subarray(r.value.latencyFrames)
  assert.ok(errDb(r.value.ir.subarray(0, want.length), want) < -30)
  const first = sent.find((x) => x.type === 'measureSweep')!
  assert.deepEqual({ ...first }, { type: 'measureSweep', startHz: 20, endHz: 20000, seconds: 2, level: 0.5, tailSeconds: 1 })
  assert.equal(sent.filter((x) => x.type === 'measureSweep').length, Math.ceil((3 * SR) / 8000), 'chunks of at most 8000 frames')
})

test('controller: silence returns the "none" level verdict and no IR; refused without a device or during a take', async () => {
  const { DeviceController } = await import('../src/main/audioDevices')
  const { svc, sent } = sweepService(null)
  const ctl = new DeviceController(svc as never, 'fake')
  const noDev = await ctl.measureSpace()
  assert.ok(!noDev.ok && /Open an audio device/.test(noDev.error))
  await ctl.open(device as never)
  const silent = await ctl.measureSpace({ seconds: 1, tailSeconds: 0.5 })
  assert.ok(silent.ok && silent.value.level === 'none' && silent.value.ir === null)
  ctl.allowMeasure = () => false
  const before = sent.length
  const during = await ctl.measureSpace()
  assert.ok(!during.ok && /Stop recording/.test(during.error))
  assert.equal(sent.length, before)
  ctl.allowMeasure = () => true
  const bad = await ctl.measureSpace({ seconds: 0.1 })
  assert.ok(!bad.ok && /1 to 30/.test(bad.error))
})

test('protocol: measureSweep is protocol 29 and its fields are bounded', async () => {
  const { requiredVersion, validateRequest, sweepRequestMs, PROTOCOL_VERSION } = await import('../src/shared/audioProtocol')
  assert.ok(PROTOCOL_VERSION >= 29, 'needs at least the measureSweep protocol')
  assert.equal(requiredVersion('measureSweep'), 29)
  assert.equal(validateRequest({ type: 'measureSweep', id: 1 }).ok, true)
  assert.equal(validateRequest({ type: 'measureSweep', id: 1, startHz: 20, endHz: 20000, seconds: 6, level: 0.5, tailSeconds: 3, inputChannel: 2 }).ok, true)
  assert.equal(validateRequest({ type: 'measureSweep', id: 1, offset: 8000 }).ok, true)
  assert.equal(validateRequest({ type: 'measureSweep', id: 1, seconds: 31 }).ok, false)
  assert.equal(validateRequest({ type: 'measureSweep', id: 1, level: 0 }).ok, false)
  assert.equal(validateRequest({ type: 'measureSweep', id: 1, tailSeconds: 16 }).ok, false)
  assert.equal(validateRequest({ type: 'measureSweep', id: 1, inputChannel: 0 }).ok, false)
  assert.equal(validateRequest({ type: 'measureSweep', id: 1, offset: -1 }).ok, false)
  assert.equal(validateRequest({ type: 'measureSweep', id: 1, frames: 3 }).ok, false)
  assert.equal(sweepRequestMs({ seconds: 6, tailSeconds: 3 }), 14_000)
  assert.equal(sweepRequestMs({}), 14_000)
})

test('level check verdicts', () => {
  assert.equal(levelVerdict(-Infinity), 'none')
  assert.equal(levelVerdict(-60), 'none')
  assert.equal(levelVerdict(-40), 'low')
  assert.equal(levelVerdict(-12), 'ok')
  assert.equal(levelVerdict(0), 'clipping')
})
