// REAL native service, clip playback (DAW-B7b), headless: no device. Decoded audio is streamed in with the protocol v3 requests
// and binary chunk frames, then mixed by the engine; `renderBlocks` (test hook, fixed clock) returns an FNV-1a checksum of the
// exact float output, so "bit exact" means the checksum equals the one computed here from the fixture.
// Run with `npm run test:native` after `npm run build:native`. Skipped when the binary is missing.
import assert from 'node:assert/strict'
import { PROTOCOL_VERSION } from '../../src/shared/audioProtocol'
import fs from 'node:fs'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import type { GraphDescription, GraphClip } from '../../src/shared/audioGraph'
import type { AudioEvent } from '../../src/shared/audioProtocol'
import { encodeClipChunk } from '../../src/shared/audioStream'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const make = () => new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })

const N = 10000
/** Interleaved stereo fixture, never exactly zero (so the first audible frame is observable). */
function fixture(n = N): Float32Array {
  const a = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    a[2 * i] = Math.fround(Math.sin((i + 1) * 0.01) * 0.8 + 0.001)
    a[2 * i + 1] = Math.fround(Math.cos((i + 1) * 0.013) * 0.6 + 0.001)
  }
  return a
}

/** FNV-1a over the float bits, L then R per frame: the same hash as renderOffline() in Main.cpp. */
function checksum(out: Float32Array): string {
  const bits = new Uint32Array(out.buffer, out.byteOffset, out.length)
  const mask = (1n << 64n) - 1n
  let h = 1469598103934665603n
  for (let i = 0; i < bits.length; i++) h = ((h ^ BigInt(bits[i]!)) * 1099511628211n) & mask
  return h.toString(16).replace(/^0+/, '')
}
const norm = (hex: unknown) => String(hex).replace(/^0+/, '')

/** Expected output: `at(i)` gives the (l, r) pair for output frame i, or null for silence. */
function expected(frames: number, at: (i: number) => [number, number] | null): string {
  const out = new Float32Array(frames * 2)
  for (let i = 0; i < frames; i++) {
    const p = at(i)
    if (p) { out[2 * i] = p[0]; out[2 * i + 1] = p[1] }
  }
  return checksum(out)
}

async function req(svc: AudioService, r: Parameters<AudioService['request']>[0]) {
  const reply = await svc.request(r)
  assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
  return reply.ok ? reply.result : {}
}

/** loadClip + chunks + endClip, like main's stream pump will do. */
async function stream(svc: AudioService, handle: number, pcm: Float32Array, chunkFrames = 4096, announce?: number) {
  const frames = pcm.length / 2
  await req(svc, { type: 'loadClip', handle, sampleRate: 48000, frames: announce ?? frames })
  for (let off = 0; off < frames; off += chunkFrames) {
    const n = Math.min(chunkFrames, frames - off)
    assert.equal(svc.sendBinary(encodeClipChunk(handle, off, pcm.subarray(off * 2, (off + n) * 2))), true)
  }
  await req(svc, { type: 'endClip', handle, frames })
}

const audio = (handle: number, start: number, length: number, extra: Partial<GraphClip['source']> = {}): GraphClip => ({ start, length, source: { kind: 'audio', handle, ...extra } })
const oneTrack = (clips: GraphClip[], extra: { gain?: number; pan?: number } = {}): GraphDescription => ({ tracks: [{ id: 't', ...extra, clips }] })

async function play(svc: AudioService, g: GraphDescription, frames: number, atSample?: number) {
  await req(svc, { type: 'setGraph', graph: g })
  await req(svc, { type: 'transport', action: 'play', ...(atSample === undefined ? {} : { atSample }) })
  return req(svc, { type: 'renderBlocks', sampleRate: 48000, frames, blockSize: 512 })
}

async function withService(fn: (svc: AudioService) => Promise<void>) {
  const svc = make()
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.equal(svc.protocolVersion, PROTOCOL_VERSION)
    await fn(svc)
  } finally {
    await svc.stop()
  }
}

test('clip: unity gain, same rate, centre = bit-exact; silent after the clip; sample-accurate start', { skip, timeout: 30000 }, () =>
  withService(async (svc) => {
    const pcm = fixture()
    await stream(svc, 1, pcm)
    const r = await play(svc, oneTrack([audio(1, 300, N)]), N + 800, 100)
    // the playhead starts at 0 when the output clock is at 100, the clip starts at timeline 300
    assert.equal(r['firstNonZero'], 400)
    const want = expected(N + 800, (i) => (i >= 400 && i < 400 + N ? [pcm[2 * (i - 400)]!, pcm[2 * (i - 400) + 1]!] : null))
    assert.equal(norm(r['checksum']), want)
    assert.equal(r['missingFrames'], 0)
  }))

test('clip: timeline loop repeats the region exactly', { skip, timeout: 30000 }, () =>
  withService(async (svc) => {
    const pcm = fixture()
    await stream(svc, 1, pcm, 2048)
    await req(svc, { type: 'transport', action: 'loop', start: 2000, end: 6000, enabled: true })
    const r = await play(svc, oneTrack([audio(1, 0, N)]), 14000)
    const pos = (i: number) => (i < 6000 ? i : 2000 + ((i - 6000) % 4000))
    assert.equal(norm(r['checksum']), expected(14000, (i) => [pcm[2 * pos(i)]!, pcm[2 * pos(i) + 1]!]))
  }))

test('clip: source offset and source loop (loopFrames)', { skip, timeout: 30000 }, () =>
  withService(async (svc) => {
    const pcm = fixture()
    await stream(svc, 1, pcm)
    const r = await play(svc, oneTrack([audio(1, 0, 9000, { offset: 100, loopFrames: 700 })]), 9500)
    const at = (i: number): [number, number] | null => (i < 9000 ? [pcm[2 * (100 + (i % 700))]!, pcm[2 * (100 + (i % 700)) + 1]!] : null)
    assert.equal(norm(r['checksum']), expected(9500, at))
  }))

test('clip: clip gain and fades follow the documented formulas (linear and equal power)', { skip, timeout: 30000 }, () =>
  withService(async (svc) => {
    const pcm = fixture()
    const LEN = 3000, FI = 100, FO = 200, GAIN = 0.5
    for (const [shapeIn, shapeOut] of [['linear', 'linear'], ['equalPower', 'equalPower'], ['linear', 'equalPower']] as const) {
      const fresh = make()
      try {
        assert.equal(await fresh.ensureStarted(), true)
        await stream(fresh, 1, pcm)
        const r = await play(fresh, oneTrack([audio(1, 0, LEN, { gain: GAIN, fadeIn: FI, fadeOut: FO, fadeInShape: shapeIn, fadeOutShape: shapeOut })]), LEN + 100)
        const gainAt = (k: number): number => {
          let g = 1
          if (k < FI) g *= shapeIn === 'linear' ? k / FI : Math.sin((k / FI) * Math.PI / 2)
          const j = LEN - 1 - k
          if (j < FO) g *= shapeOut === 'linear' ? j / FO : Math.sin((j / FO) * Math.PI / 2)
          return Math.fround(Math.fround(GAIN) * Math.fround(g))
        }
        const at = (i: number): [number, number] | null => {
          if (i >= LEN) return null
          const g = gainAt(i)
          // "+ 0" turns a negative zero (negative sample at gain 0) into +0, as the engine's accumulation (0 + x) does
          return [Math.fround(pcm[2 * i]! * g) + 0, Math.fround(pcm[2 * i + 1]! * g) + 0]
        }
        assert.equal(norm(r['checksum']), expected(LEN + 100, at), `${shapeIn}/${shapeOut}`)
        assert.equal(r['firstNonZero'], 1, 'a fade in starts at exactly 0')
      } finally {
        await fresh.stop()
      }
    }
  }))

test('clip: gain envelope (MX-3) follows the documented rule bit-exactly, with clip gain and fades; bad envelopes are refused', { skip, timeout: 40000 }, () =>
  withService(async (svc) => {
    const pcm = fixture()
    const LEN = 3000, GAIN = 0.5, FI = 100
    const env: Array<[number, number]> = [[200, 1], [900, 0.25], [900, 2], [2000, 0], [2500, 0.75]]
    const envAt = (k: number): number => {
      if (k <= env[0]![0]) return Math.fround(env[0]![1])
      let seg = 0
      while (seg + 1 < env.length && k >= env[seg + 1]![0]) seg++
      if (seg + 1 >= env.length) return Math.fround(env[env.length - 1]![1])
      const a = Math.fround(env[seg]![1]), b = Math.fround(env[seg + 1]![1])
      return Math.fround(a + ((b - a) * (k - env[seg]![0])) / (env[seg + 1]![0] - env[seg]![0]))
    }
    await stream(svc, 1, pcm)
    const r = await play(svc, oneTrack([audio(1, 0, LEN, { gain: GAIN, fadeIn: FI, env })]), LEN + 100)
    const at = (i: number): [number, number] | null => {
      if (i >= LEN) return null
      const fade = Math.fround(i < FI ? i / FI : 1)
      const g = Math.fround(Math.fround(Math.fround(GAIN) * envAt(i)) * fade)
      return [Math.fround(pcm[2 * i]! * g) + 0, Math.fround(pcm[2 * i + 1]! * g) + 0]
    }
    assert.equal(norm(r['checksum']), expected(LEN + 100, at))
    // no envelope: unchanged from the plain clip-gain path (same checksum as before MX-3 would give)
    const fresh = make()
    try {
      assert.equal(await fresh.ensureStarted(), true)
      await stream(fresh, 1, pcm)
      const plain = await play(fresh, oneTrack([audio(1, 0, LEN, { gain: GAIN })]), LEN + 100)
      assert.equal(norm(plain['checksum']), expected(LEN + 100, (i) => (i < LEN ? [Math.fround(pcm[2 * i]! * 0.5), Math.fround(pcm[2 * i + 1]! * 0.5)] : null)))
    } finally {
      await fresh.stop()
    }
    const withSource = (source: object): GraphDescription => ({ tracks: [{ id: 't', clips: [{ start: 0, length: LEN, source }] }] }) as unknown as GraphDescription
    for (const bad of [[], [[5, 1], [1, 1]], [[LEN + 1, 1]], [[0, 9]]]) {
      const reply = await svc.request({ type: 'setGraph', graph: withSource({ kind: 'audio', handle: 1, env: bad }) })
      assert.equal(reply.ok, false, JSON.stringify(bad))
    }
  }))

test('clip: pan is a balance for stereo audio (the louder side stays at unity)', { skip, timeout: 30000 }, () =>
  withService(async (svc) => {
    const pcm = fixture()
    await stream(svc, 1, pcm)
    const r = await play(svc, oneTrack([audio(1, 0, 4000)], { pan: 0.5 }), 4000)
    // pan 0.5: left x0.5, right x1 (the engine's slew is already settled: a new track snaps to its target)
    assert.equal(norm(r['checksum']), expected(4000, (i) => [Math.fround(Math.fround(pcm[2 * i]! * 1) * 0.5), pcm[2 * i + 1]!]))
  }))

test('clip: project pan law (MX-4) reaches the real service and offline render: default = no field, each law differs, bad law refused', { skip, timeout: 40000 }, () =>
  withService(async (svc) => {
    const g = (law?: number): GraphDescription => ({ ...(law === undefined ? {} : { panLaw: law }), tracks: [{ id: 't', pan: 0.5, clips: [{ start: 0, length: 4000, source: { kind: 'dc', amp: 0.5 } }] }] })
    const sums = new Map<string, string>()
    // A fresh service per law: a second graph on a running service starts from the first one's smoothed state.
    for (const law of [undefined, -3, 0, -4.5, -6]) await withService(async (s) => { sums.set(String(law), norm((await play(s, g(law), 4000))['checksum'])) })
    assert.equal(sums.get('-3'), sums.get('undefined'), 'the default law is the old behaviour, byte for byte')
    assert.equal(new Set([sums.get('-3'), sums.get('0'), sums.get('-4.5'), sums.get('-6')]).size, 4, 'each law renders differently')
    const bad = await svc.request({ type: 'setGraph', graph: g(-2) })
    assert.equal(bad.ok, false)
    assert.equal((await svc.request({ type: 'setGraph', graph: g(-6) })).ok, true, 'the service keeps working after a refusal')
  }))

test('clip: missing media (handle never loaded) is accepted and plays silence, counted', { skip, timeout: 40000 }, () =>
  withService(async (svc) => {
    const r = await play(svc, oneTrack([audio(99, 0, 5000)]), 6000)
    assert.equal(r['peak'], 0)
    assert.equal(r['missingFrames'], 5000)
  }))

test('clip: a loaded but unstreamed clip is silent; unload while playing is silent from then on', { skip, timeout: 40000 }, () =>
  withService(async (svc) => {
    await req(svc, { type: 'loadClip', handle: 5, sampleRate: 48000, frames: 8192 })
    let r = await play(svc, oneTrack([audio(5, 0, 8192)]), 4096)
    assert.equal(r['peak'], 0)
    assert.equal(r['missingFrames'], 4096)
    const pcm = fixture(8192)
    // stream afterwards: the same (already published) graph now plays it, because the buffer is shared, not copied
    for (let off = 0; off < 8192; off += 4096) svc.sendBinary(encodeClipChunk(5, off, pcm.subarray(off * 2, (off + 4096) * 2)))
    await req(svc, { type: 'endClip', handle: 5, frames: 8192 })
    await req(svc, { type: 'transport', action: 'locate', position: 0 })
    r = await req(svc, { type: 'renderBlocks', sampleRate: 48000, frames: 4096, blockSize: 256 })
    assert.equal(norm(r['checksum']), expected(4096, (i) => [pcm[2 * i]!, pcm[2 * i + 1]!]))
    await req(svc, { type: 'unloadClip', handle: 5 })
    await req(svc, { type: 'transport', action: 'locate', position: 0 })
    const before = Number(r['missingFrames'])
    r = await req(svc, { type: 'renderBlocks', sampleRate: 48000, frames: 1024, blockSize: 256 })
    assert.equal(r['peak'], 0, 'unloaded: silent')
    assert.equal(Number(r['missingFrames']) - before, 1024)
  }))

test('clip: dropClipRange silences whole pages only; streaming the range again restores bit-exact output', { skip, timeout: 40000 }, () =>
  withService(async (svc) => {
    const pcm = fixture(8192)
    await stream(svc, 1, pcm)
    await req(svc, { type: 'setGraph', graph: oneTrack([audio(1, 0, 8192)]) })
    await req(svc, { type: 'dropClipRange', handle: 1, offset: 2048, frames: 2048 })
    await req(svc, { type: 'transport', action: 'play' })
    let r = await req(svc, { type: 'renderBlocks', sampleRate: 48000, frames: 8192, blockSize: 512 })
    assert.equal(norm(r['checksum']), expected(8192, (i) => (i >= 2048 && i < 4096 ? null : [pcm[2 * i]!, pcm[2 * i + 1]!])))
    assert.equal(r['missingFrames'], 2048)
    svc.sendBinary(encodeClipChunk(1, 2048, pcm.subarray(4096, 8192)))
    await req(svc, { type: 'transport', action: 'locate', position: 0 })
    r = await req(svc, { type: 'renderBlocks', sampleRate: 48000, frames: 8192, blockSize: 512 })
    assert.equal(norm(r['checksum']), expected(8192, (i) => [pcm[2 * i]!, pcm[2 * i + 1]!]))
  }))

test('clip: the real decoded length may be shorter than announced; the rest is silent, not "missing"', { skip, timeout: 30000 }, () =>
  withService(async (svc) => {
    const pcm = fixture(5000)
    await stream(svc, 1, pcm, 4096, 8192) // announced 8192, decoded 5000
    const r = await play(svc, oneTrack([audio(1, 0, 8192)]), 8192)
    assert.equal(norm(r['checksum']), expected(8192, (i) => (i < 5000 ? [pcm[2 * i]!, pcm[2 * i + 1]!] : null)))
    assert.equal(r['missingFrames'], 0)
  }))

test('clip: validation. bad requests and chunks are refused, nothing crashes, the service keeps playing', { skip, timeout: 40000 }, () =>
  withService(async (svc) => {
    const acks: AudioEvent[] = []
    svc.addEventListener((e) => { if (e.name === 'clipAck') acks.push(e) })
    const refuse = async (r: Parameters<AudioService['request']>[0], re: RegExp) => {
      const reply = await svc.request(r)
      assert.equal(reply.ok, false, JSON.stringify(r))
      assert.match(String(!reply.ok && reply.error), re)
    }
    await req(svc, { type: 'loadClip', handle: 1, sampleRate: 48000, frames: 4096 })
    await refuse({ type: 'loadClip', handle: 1, sampleRate: 48000, frames: 4096 }, /already loaded/)
    await refuse({ type: 'loadClip', handle: 2, sampleRate: 48000, frames: 48000 * 3600 + 1 }, /out of range/)
    await refuse({ type: 'loadClip', handle: 0, sampleRate: 48000, frames: 10 }, /handle/)
    await refuse({ type: 'loadClip', handle: 2, sampleRate: 12345, frames: 10 }, /sample rate/)
    await refuse({ type: 'endClip', handle: 7, frames: 1 }, /unknown clip/)
    await refuse({ type: 'endClip', handle: 1, frames: 4097 }, /out of range/)
    await refuse({ type: 'unloadClip', handle: 7 }, /unknown clip/)
    await refuse({ type: 'dropClipRange', handle: 1, offset: 4000, frames: 200 }, /outside/)
    // graph validation: fades longer than the clip, bad shape, bad handle, audio fields on a sine
    const withSource = (source: Record<string, unknown>) => ({ tracks: [{ id: 't', clips: [{ start: 0, length: 100, source }] }] }) as unknown as GraphDescription
    await refuse({ type: 'setGraph', graph: withSource({ kind: 'audio', handle: 1, fadeIn: 101 }) }, /fade/)
    await refuse({ type: 'setGraph', graph: withSource({ kind: 'audio', handle: 1, fadeOutShape: 'cubic' }) }, /shape/)
    await refuse({ type: 'setGraph', graph: withSource({ kind: 'audio', handle: 0 }) }, /handle/)
    await refuse({ type: 'setGraph', graph: withSource({ kind: 'audio' }) }, /handle/)
    await refuse({ type: 'setGraph', graph: withSource({ kind: 'audio', handle: 1, gain: 9 }) }, /gain/)
    await refuse({ type: 'setGraph', graph: withSource({ kind: 'sine', handle: 1 }) }, /source/)
    // bad chunks (sent raw): each is answered with clipAck ok:false
    const good = fixture(1024)
    svc.sendBinary(encodeClipChunk(9, 0, good)) // unknown handle
    svc.sendBinary(encodeClipChunk(1, 100, good)) // not page aligned
    svc.sendBinary(encodeClipChunk(1, 4096, good)) // beyond the announced length
    const nan = new Uint8Array(encodeClipChunk(1, 0, good))
    new DataView(nan.buffer).setUint32(16, 0x7fc00000, true) // first sample = NaN
    svc.sendBinary(nan)
    const short = new Uint8Array(20)
    svc.sendBinary(short)
    await sleep(400)
    const flat = acks.flatMap((e) => (e.data['ok'] === false ? [String(e.data['error'])] : []))
    // events are coalesced per name, so at least the last refusal arrives; every refusal leaves the service healthy
    assert.ok(flat.length >= 1, `got ${JSON.stringify(acks.map((e) => e.data))}`)
    const st = await req(svc, { type: 'getEngineState' })
    assert.equal(st['tracks'], 0)
    svc.sendBinary(encodeClipChunk(1, 0, fixture(1024))) // a good one still works afterwards
    await req(svc, { type: 'endClip', handle: 1, frames: 1024 })
  }))

test('clip: manual null clock. position follows exactly, a clip at the engine rate loads, another rate is refused', { skip, timeout: 30000 }, () =>
  withService(async (svc) => {
    await req(svc, { type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })
    const reply = await svc.request({ type: 'loadClip', handle: 3, sampleRate: 44100, frames: 4096 })
    assert.equal(reply.ok, false, 'a clip is decoded at the project rate; another rate is refused')
    const pcm = fixture(8192)
    await stream(svc, 3, pcm)
    await req(svc, { type: 'setGraph', graph: oneTrack([audio(3, 0, 8192)]) })
    await req(svc, { type: 'transport', action: 'play' })
    await req(svc, { type: 'advanceNull', frames: 6000 })
    const st = await req(svc, { type: 'getEngineState' })
    assert.equal(st['position'], 6000)
    assert.equal(st['missingFrames'], 0)
    assert.equal(st['callbackOverruns'], 0)
    await req(svc, { type: 'transport', action: 'locate', position: 1000 })
    await req(svc, { type: 'advanceNull', frames: 512 })
    const st2 = await req(svc, { type: 'getEngineState' })
    assert.equal(st2['position'], 1512, 'locate during playback')
  }))
