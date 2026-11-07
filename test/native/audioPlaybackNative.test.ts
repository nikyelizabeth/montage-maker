// REAL native service (DAW-B7d2), headless: the stream pump (real FFmpeg decode, real clipAck credit return) and the playback
// session feed the engine, and the output is checked bit-exact against the generated WAV. Run with `npm run test:native` after
// `npm run build:native`. Skipped when the binary is missing.
import assert from 'node:assert/strict'
import { PROTOCOL_VERSION } from '../../src/shared/audioProtocol'
import fs from 'node:fs'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { AudioEngineSession } from '../../src/main/audioEngine'
import { ClipPump, PlaybackSession } from '../../src/main/audioPump'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { FFMPEG } from '../../src/main/ffmpeg'
import { RateGate } from '../../src/shared/audioPlayback'
import { validateTransportState, type TransportState } from '../../src/shared/audioProtocol'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../../src/shared/music/model'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const make = () => new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })

function wavBytes(rate: number, samples: Int16Array): Buffer {
  const data = Buffer.alloc(samples.length * 2)
  samples.forEach((s, i) => data.writeInt16LE(s, i * 2))
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8)
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(rate, 24)
  h.writeUInt32LE(rate * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36); h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}
function stereo(frames: number): Int16Array {
  const pcm = new Int16Array(frames * 2)
  for (let i = 0; i < frames; i++) { pcm[i * 2] = ((i * 37) % 60000) - 30000; pcm[i * 2 + 1] = 32767 - ((i * 11) % 60000) }
  return pcm
}
function checksum(out: Float32Array): string {
  const bits = new Uint32Array(out.buffer, out.byteOffset, out.length)
  const mask = (1n << 64n) - 1n
  let h = 1469598103934665603n
  for (let i = 0; i < bits.length; i++) h = ((h ^ BigInt(bits[i]!)) * 1099511628211n) & mask
  return h.toString(16).replace(/^0+/, '')
}
const norm = (hex: unknown): string => String(hex).replace(/^0+/, '')
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

function section(start: number, length: number): MusicSection {
  let s = emptyMusicSection(48000)
  for (const c of [{ op: 'addTrack', id: 't1', name: 't1', type: 'audio' }, { op: 'addClip', trackId: 't1', clip: { id: 'c1', media: { kind: 'library', id: 'm1' }, start, length } }] as const) {
    const r = applyMusicCommand(s, c)
    assert.ok(r.ok)
    if (r.ok) s = r.section
  }
  return s
}

async function withFixture(frames: number, fn: (svc: AudioService, file: string, pcm: Int16Array) => Promise<void>): Promise<void> {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-pbn-'))
  const svc = make()
  try {
    const pcm = stereo(frames)
    const file = path.join(dir, 'a.wav')
    writeFileSync(file, wavBytes(48000, pcm))
    assert.equal(await svc.ensureStarted(), true)
    assert.equal(svc.protocolVersion, PROTOCOL_VERSION)
    await fn(svc, file, pcm)
  } finally {
    await svc.stop()
    rmSync(dir, { recursive: true, force: true })
  }
}

const newSession = (svc: AudioService, file: string, frames: number): PlaybackSession =>
  new PlaybackSession(svc, new AudioEngineSession(svc), new ClipPump(svc, { bin: FFMPEG }), async () => ({ ok: true, input: async () => ({ path: file }), sourceChannels: 2, frames }))

test('playback: a section streamed from a WAV through the pump plays bit-exact; a 700k-frame file passes the real credit window', { skip, timeout: 60000 }, () =>
  withFixture(700_000, async (svc, file, pcm) => {
    const s = newSession(svc, file, 700_000)
    const r = await s.sync(section(1000, 700_000), { 'library:m1': 'x' })
    assert.equal(r.ok, true, JSON.stringify(r))
    assert.deepEqual(r.loaded, ['library:m1'])
    assert.equal(s.pump.pendingBytes, 0) // every chunk was acknowledged by the real service
    assert.equal((await s.engine.transport({ action: 'play' })).ok, true)
    const total = 1000 + 700_000
    const out = await svc.request({ type: 'renderBlocks', sampleRate: 48000, frames: total, blockSize: 512 })
    assert.ok(out.ok, out.ok ? '' : out.error)
    if (!out.ok) return
    const want = new Float32Array(total * 2)
    for (let i = 0; i < 700_000; i++) { want[(1000 + i) * 2] = pcm[i * 2]! / 32768; want[(1000 + i) * 2 + 1] = pcm[i * 2 + 1]! / 32768 }
    assert.equal(norm(out.result['checksum']), checksum(want))
    assert.equal(out.result['missingFrames'], 0)
  }))

test('playback: removing the clip from the section unloads it (silence) and a changed section is replayed from the new graph', { skip, timeout: 30000 }, () =>
  withFixture(5000, async (svc, file) => {
    const s = newSession(svc, file, 5000)
    assert.equal((await s.sync(section(0, 5000), { 'library:m1': 'x' })).ok, true)
    const empty = emptyMusicSection(48000)
    assert.equal((await s.sync(empty, {})).ok, true)
    assert.deepEqual(s.loadedKeys, [])
    assert.equal((await s.engine.transport({ action: 'play' })).ok, true)
    const out = await svc.request({ type: 'renderBlocks', sampleRate: 48000, frames: 6000, blockSize: 512 })
    assert.ok(out.ok)
    if (out.ok) assert.equal(norm(out.result['checksum']), checksum(new Float32Array(12000)))
  }))

test('transport: reports arrive while playing (null clock), validated, and the gate keeps them at or below 60 per second', { skip, timeout: 30000 }, () =>
  withFixture(2000, async (svc) => {
    const engine = new AudioEngineSession(svc)
    const got: TransportState[] = []
    const emitted: number[] = []
    const gate = new RateGate<TransportState>((st) => emitted.push(Date.now()))
    svc.addEventListener((e) => {
      if (e.name !== 'transportState') return
      const v = validateTransportState(e.data)
      assert.ok(v.ok, 'transportState must validate')
      if (v.ok) { got.push(v.value); gate.push(v.value) }
    })
    const nd = await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 512 })
    assert.ok(nd.ok, nd.ok ? '' : nd.error)
    assert.ok((await svc.request({ type: 'setTransportReports', hz: 60 })).ok)
    assert.equal((await engine.transport({ action: 'locate', position: 4800 })).ok, true)
    assert.equal((await engine.transport({ action: 'play' })).ok, true)
    await sleep(700)
    assert.equal((await engine.transport({ action: 'stop' })).ok, true)
    await sleep(100)
    gate.dispose()
    assert.ok(got.length >= 3, `got ${got.length} reports`)
    assert.ok(got.some((g) => g.playing))
    assert.ok(Math.max(...got.map((g) => g.samplePosition)) > 4800)
    const per = (ms: number): number => Math.max(0, ...emitted.map((t) => emitted.filter((u) => u >= t && u < t + ms).length))
    assert.ok(per(1000) <= 61, `emitted ${per(1000)} in one second`)
  }))
