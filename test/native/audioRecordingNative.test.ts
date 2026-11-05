// REAL native service, multitrack input recording (DAW-C2b), headless: the manual null clock carries a deterministic input signal
// (`setNullInput`, test hook), the recorder copies it into per-track rings, a writer thread drains them into the bounded MEMORY
// sink (the crash-safe file capture is DAW-C5), and `recSinkRead` returns an FNV-1a hash of the float bits, which must equal the hash
// of the expected signal computed here (bit exact). Run with `npm run test:native` after `npm run build:native`.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { RecordingSession } from '../../src/main/audioRecording'
import { RecordingStore } from '../../src/main/recordingStore'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { nullInputSample, validateRecStatus, type AudioEvent } from '../../src/shared/audioProtocol'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const make = (hooks: boolean) => new AudioService({ ...opts!, args: [...(opts!.args ?? []), ...(hooks ? ['--test-hooks'] : [])], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })

async function req(svc: AudioService, r: Parameters<AudioService['request']>[0]) {
  const reply = await svc.request(r)
  assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
  return reply.ok ? reply.result : {}
}
const refused = async (svc: AudioService, r: Parameters<AudioService['request']>[0]) => {
  const reply = await svc.request(r)
  assert.equal(reply.ok, false, `${r.type} should be refused`)
  return reply.ok ? '' : reply.error
}

/** FNV-1a over the float bits, interleaved, exactly like recSinkRead in Main.cpp. */
function expectedHash(frames: number, inputs: number[], gain = 1): string {
  const mask = (1n << 64n) - 1n
  const f = new Float32Array(1)
  const u = new Uint32Array(f.buffer)
  let h = 1469598103934665603n
  for (let n = 0; n < frames; n++)
    for (const ch of inputs) {
      f[0] = Math.fround(nullInputSample(n, ch) * gain)
      h = ((h ^ BigInt(u[0]!)) * 1099511628211n) & mask
    }
  return h.toString(16).replace(/^0+/, '')
}
const norm = (hex: unknown) => String(hex).replace(/^0+/, '')

async function withNull(bufferFrames: number, fn: (svc: AudioService) => Promise<void>) {
  const svc = make(true)
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.equal(svc.protocolVersion, 5)
    await req(svc, { type: 'openNullDevice', sampleRate: 48000, bufferFrames, manual: true })
    await req(svc, { type: 'setNullInput', channels: 3 })
    await fn(svc)
  } finally {
    await svc.stop()
  }
}

for (const block of [256, 512]) {
  test(`recording: three input channels, block ${block}: bit-exact capture, shared input, gain, stop`, { skip, timeout: 60000 }, () =>
    withNull(block, async (svc) => {
      const st = await req(svc, { type: 'recConfigure', tracks: [[0, 1], [2], [0]] })
      assert.equal(st['deviceInputs'], 3)
      await req(svc, { type: 'recTrack', track: 0, armed: true })
      await req(svc, { type: 'recTrack', track: 1, armed: true, gain: 0.5 })
      await req(svc, { type: 'recTrack', track: 2, armed: true })
      const started = await req(svc, { type: 'recStart' })
      assert.equal(started['armed'], 3)
      const frames = 100_000
      await req(svc, { type: 'advanceNull', frames })
      const stopped = await req(svc, { type: 'recStop' })
      assert.ok(validateRecStatus(stopped).ok)
      const tr = stopped['tracks'] as { recordedFrames: number; lostFrames: number; clipped: boolean }[]
      for (const t of tr) {
        assert.equal(t.recordedFrames, frames)
        assert.equal(t.lostFrames, 0)
        assert.equal(t.clipped, false)
      }
      const s0 = await req(svc, { type: 'recSinkRead', track: 0 })
      assert.equal(s0['frames'], frames)
      assert.equal(norm(s0['floatHash']), expectedHash(frames, [0, 1]))
      const s1 = await req(svc, { type: 'recSinkRead', track: 1 })
      assert.equal(norm(s1['floatHash']), expectedHash(frames, [2], 0.5), 'input gain applied exactly')
      const s2 = await req(svc, { type: 'recSinkRead', track: 2 })
      assert.equal(norm(s2['floatHash']), expectedHash(frames, [0]), 'two tracks may share one input')
      assert.equal(s2['frames'], frames)
      assert.equal((await req(svc, { type: 'recStatus' }))['sinkDroppedFrames'], 0)
    }))
}

test('recording: arm and disarm decide which tracks record; a disarmed track stays empty; stop ends the take', { skip, timeout: 60000 }, () =>
  withNull(256, async (svc) => {
    await req(svc, { type: 'recConfigure', tracks: [[0], [1]] })
    await req(svc, { type: 'recTrack', track: 0, armed: true })
    await req(svc, { type: 'recTrack', track: 1, armed: true })
    await req(svc, { type: 'recTrack', track: 1, armed: false })
    assert.equal((await req(svc, { type: 'recStart' }))['armed'], 1)
    await req(svc, { type: 'advanceNull', frames: 4096 })
    // Arming during a take does not start that track: it joins with the next take.
    await req(svc, { type: 'recTrack', track: 1, armed: true })
    await req(svc, { type: 'advanceNull', frames: 4096 })
    await req(svc, { type: 'recStop' })
    const a = await req(svc, { type: 'recSinkRead', track: 0 })
    const b = await req(svc, { type: 'recSinkRead', track: 1 })
    assert.equal(a['frames'], 8192)
    assert.equal(norm(a['floatHash']), expectedHash(8192, [0]))
    assert.equal(b['frames'], 0)
    // After stop nothing more is captured, and a second take starts clean.
    await req(svc, { type: 'advanceNull', frames: 1000 })
    assert.equal((await req(svc, { type: 'recSinkRead', track: 0 }))['frames'], 8192)
    assert.equal((await req(svc, { type: 'recStart' }))['armed'], 2)
    await req(svc, { type: 'advanceNull', frames: 512 })
    await req(svc, { type: 'recStop' })
    assert.equal((await req(svc, { type: 'recSinkRead', track: 1 }))['frames'], 512)
    assert.equal((await req(svc, { type: 'recSinkRead', track: 0 }))['frames'], 512)
  }))

test('recording: refusals (reconfigure while recording, stop when idle, nothing armed, input out of range)', { skip, timeout: 60000 }, () =>
  withNull(256, async (svc) => {
    assert.match(await refused(svc, { type: 'recConfigure', tracks: [[3]] }), /input channel not available/)
    await req(svc, { type: 'recConfigure', tracks: [[0]] })
    assert.match(await refused(svc, { type: 'recStart' }), /no track is armed/)
    assert.match(await refused(svc, { type: 'recStop' }), /not recording/)
    assert.match(await refused(svc, { type: 'recTrack', track: 5, armed: true }), /no such recording track/)
    await req(svc, { type: 'recTrack', track: 0, armed: true })
    await req(svc, { type: 'recStart' })
    assert.match(await refused(svc, { type: 'recConfigure', tracks: [[0]] }), /while recording/)
    assert.match(await refused(svc, { type: 'recStart' }), /already recording/)
    assert.match(await refused(svc, { type: 'recSinkRead', track: 0 }), /recording is running/)
    await req(svc, { type: 'recStop' })
  }))

test('recording: status events carry meters while armed, and the peak is read-and-reset', { skip, timeout: 60000 }, () =>
  withNull(256, async (svc) => {
    const seen: Record<string, unknown>[] = []
    svc.addEventListener((e: AudioEvent) => {
      if (e.name === 'recStatus') seen.push(e.data)
    })
    await req(svc, { type: 'recConfigure', tracks: [[0, 1]] })
    await req(svc, { type: 'recTrack', track: 0, armed: true })
    await req(svc, { type: 'advanceNull', frames: 2048 }) // armed, not recording: meters only
    const loud = () => seen.find((d) => ((d['tracks'] as { peak: number }[])[0]?.peak ?? 0) > 0)
    for (let i = 0; i < 40 && !loud(); i++) await sleep(50)
    assert.ok(seen.length > 0, 'a recStatus event arrives while a track is armed')
    const ev = validateRecStatus(loud())
    assert.ok(ev.ok, 'an event carries the peak of the block that was just processed')
    assert.ok(ev.ok && ev.value.tracks[0]!.peak > 0.4 && ev.value.tracks[0]!.peak <= 0.5, 'peak of the test signal (0.5 at most)')
    assert.equal(ev.ok && ev.value.tracks[0]!.recordedFrames, 0)
    assert.equal(ev.ok && ev.value.recording, false)
    // The peak was consumed by that event: a later event reads (near) zero until new audio arrives.
    const idx = seen.indexOf(loud()!)
    for (let i = 0; i < 40 && seen.length <= idx + 1; i++) await sleep(50)
    assert.equal(((seen[idx + 1]!['tracks'] as { peak: number }[])[0]!.peak), 0)
  }))

/** The test signal as the store holds it: interleaved float32 for `inputs` at gain 1. */
function expectedSamples(frames: number, inputs: number[]): Float32Array {
  const f = new Float32Array(frames * inputs.length)
  for (let n = 0; n < frames; n++) inputs.forEach((ch, c) => { f[n * inputs.length + c] = nullInputSample(n, ch) })
  return f
}

test('recording: DAW-C5 capture through RecordingSession and the crash-safe store is bit-exact (plain and protected)', { skip, timeout: 90000 }, async () => {
  for (const protectedProfile of [false, true]) {
    const work = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-cap-'))
    const key = randomBytes(32)
    const domain = randomBytes(16).toString('hex')
    const store = new RecordingStore(work, () => (protectedProfile ? { protected: true, domain, key: () => key } : { protected: false }))
    try {
      await withNull(256, async (svc) => {
        const s = new RecordingSession(svc, { available: () => true, capture: { store, sampleRate: () => 48000 } })
        assert.equal((await s.configure([[0, 1], [2]])).ok, true)
        assert.equal((await s.setTrack(0, { armed: true })).ok, true)
        assert.equal((await s.setTrack(1, { armed: true })).ok, true)
        assert.equal((await s.start()).ok, true)
        await req(svc, { type: 'advanceNull', frames: 100_000 })
        assert.equal((await s.stop()).ok, true)
        const t = s.lastTake!
        assert.equal(t.error, undefined)
        assert.equal(t.finished, true)
        assert.deepEqual(t.frames, [100_000, 100_000])
        for (const [track, inputs] of [[0, [0, 1]], [1, [2]]] as const) {
          const r = await store.readTrack(t.id, track)
          assert.ok(r)
          assert.equal(r.channels, inputs.length)
          assert.deepEqual(r.samples, expectedSamples(100_000, [...inputs]))
        }
        assert.equal((await store.scan()).length, 0, 'a normal stop leaves nothing to recover')
        if (protectedProfile) {
          const marker = Buffer.alloc(8)
          marker.writeFloatLE(nullInputSample(1000, 0), 0)
          marker.writeFloatLE(nullInputSample(1000, 1), 4)
          for (const f of fs.readdirSync(path.join(work, t.id))) assert.equal(fs.readFileSync(path.join(work, t.id, f)).includes(marker), false, `plaintext in ${f}`)
        }
      })
    } finally {
      fs.rmSync(work, { recursive: true, force: true })
    }
  }
})

test('recording: the service dying mid-take keeps every flushed block and offers the take for recovery', { skip, timeout: 90000 }, async () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-cap-'))
  const store = new RecordingStore(work, () => ({ protected: false }))
  try {
    await withNull(256, async (svc) => {
      const s = new RecordingSession(svc, { available: () => true, capture: { store, sampleRate: () => 48000 } })
      await s.configure([[0, 1]])
      await s.setTrack(0, { armed: true })
      assert.equal((await s.start()).ok, true)
      await req(svc, { type: 'advanceNull', frames: 20_000 })
      for (let i = 0; i < 100 && (await store.scan())[0]?.tracks[0]?.frames !== 20_000; i++) await sleep(50)
      await svc.stop() // the engine goes away without a recStop
      for (let i = 0; i < 100 && s.lastTake?.error === undefined; i++) await sleep(50)
      assert.ok(s.lastTake?.error, 'the capture reports why it ended')
      assert.equal(s.lastTake?.finished, false)
      const found = await store.scan()
      assert.equal(found.length, 1)
      assert.equal(found[0]!.tracks[0]!.frames, 20_000)
      const r = await store.readTrack(found[0]!.id, 0)
      assert.deepEqual(r!.samples, expectedSamples(20_000, [0, 1]))
    })
  } finally {
    fs.rmSync(work, { recursive: true, force: true })
  }
})

test('recording: a normal (non-test-hooks) service refuses the test hooks (recording itself is allowed since DAW-C5)', { skip, timeout: 30000 }, async () => {
  const svc = make(false)
  try {
    assert.equal(await svc.ensureStarted(), true)
    await req(svc, { type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })
    await req(svc, { type: 'recConfigure', tracks: [] })
    assert.match(await refused(svc, { type: 'recStart' }), /no recording tracks/)
    assert.match(await refused(svc, { type: 'setNullInput', channels: 2 }), /test hooks/)
    assert.match(await refused(svc, { type: 'recSinkRead', track: 0 }), /test hooks/)
  } finally {
    await svc.stop()
  }
})
