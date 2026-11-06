// DAW-C9: lock / logout / device disconnect during a recording, and the content-hash waveform cache.
// The take is stopped safely, everything the engine had queued is sealed and flushed with a pinned key copy (the live key is
// zeroed by the lock), the take stays recoverable, a notice is raised, and no plaintext pattern is left on disk.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import type { AudioEvent, AudioReply } from '../src/shared/audioProtocol'
import { RecordingSession, type RecordingNoticeReason } from '../src/main/audioRecording'
import type { AudioService } from '../src/main/audioService'
import { RecordingStore, type Protection } from '../src/main/recordingStore'
import { encryptedPeakStore, getContentPeaks, plainPeakStore } from '../src/main/audioPeaks'

const DOMAIN = 'ab'.repeat(16)

function status(recording: boolean) {
  return {
    recording, deviceInputs: 2, samplePosition: 0, startPosition: 0, sinkDroppedFrames: 0,
    tracks: [{ armed: true, gain: 1, monitor: 'off', peak: 0, clipped: false, clippedSamples: 0, recordedFrames: 0, lostFrames: 0 }]
  }
}

/** A service whose recorder holds `queued` frames of a recognisable sample value until they are pulled. */
function fake(queued: number, value: number, dropped = 0) {
  let remaining = queued
  let offset = 0
  let rec = false
  let ev: ((e: AudioEvent) => void) | null = null
  const svc = {
    addReadyListener: () => {},
    addEventListener: (f: (e: AudioEvent) => void) => { ev = f },
    request: async (r: Record<string, unknown>): Promise<AudioReply> => {
      if (r['type'] === 'recStart') rec = true
      if (r['type'] === 'recStop') rec = false
      if (r['type'] === 'recPull') {
        const n = Math.min(remaining, r['frames'] as number)
        const f = new Float32Array(n).fill(value)
        const out = { offset, frames: n, channels: 1, data: Buffer.from(f.buffer).toString('base64'), remaining: remaining - n, dropped }
        offset += n
        remaining -= n
        return { type: 'reply', id: 1, ok: true, result: out }
      }
      return { type: 'reply', id: 1, ok: true, result: status(rec) as unknown as Record<string, unknown> }
    }
  }
  return { svc: svc as unknown as AudioService, event: (e: AudioEvent) => ev!(e), isRecording: () => rec }
}

function files(dir: string): string[] {
  const out: string[] = []
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n)
    if (statSync(p).isDirectory()) out.push(...files(p))
    else out.push(p)
  }
  return out
}

async function setup(prot: boolean, queued: number, value: number, dropped = 0) {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-lock-'))
  const key = randomBytes(32)
  let locked = false
  const protection = (): Protection => (prot ? { protected: true, domain: DOMAIN, key: () => (locked ? null : key) } : { protected: false })
  const store = new RecordingStore(root, protection)
  const f = fake(queued, value, dropped)
  const s = new RecordingSession(f.svc, { available: () => true, capture: { store, sampleRate: () => 48000, mediaDir: path.join(tmpdir(), 'mm-rec-media-test') } })
  const notices: { reason: RecordingNoticeReason; message: string }[] = []
  s.onNotice((reason, message) => notices.push({ reason, message }))
  assert.equal((await s.configure([[0]])).ok, true)
  assert.equal((await s.setTrack(0, { armed: true })).ok, true)
  return { root, key, store, s, f, notices, lock: () => { locked = true; key.fill(0) } }
}

test('capture queue loss stops recording, drains every queued frame and reports a recoverable error', async () => {
  const { root, store, s, f, notices } = await setup(true, 20000, 0.25, 17)
  try {
    assert.equal((await s.start()).ok, true)
    for (let i = 0; i < 100 && s.hasOpenTake; i++) await new Promise((resolve) => setTimeout(resolve, 5))
    assert.equal(s.hasOpenTake, false)
    assert.equal(f.isRecording(), false)
    assert.equal(s.lastTake?.finished, false)
    assert.equal(s.lastTake?.recoverable, true)
    assert.match(s.lastTake?.error ?? '', /dropped recording frames/)
    assert.equal((await store.scan())[0]?.tracks[0]?.frames, 20000)
    assert.equal(notices[0]?.reason, 'capture')
    const stopped = await s.stop()
    assert.equal(stopped.ok, false, 'a truncated take must never report a successful normal stop')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('lock during a protected recording: queued audio is sealed and flushed, the take stays recoverable, nothing plaintext remains', async () => {
  const { root, store, s, f, notices, lock } = await setup(true, 20000, 0.3)
  try {
    assert.equal((await s.start()).ok, true)
    // the lock: pin first (synchronously, as the beforeLock hook does), then the key disappears
    const stopping = s.safeStop('lock')
    lock()
    const take = await stopping
    assert.equal(take?.stoppedBy, 'lock')
    assert.equal(take?.recoverable, true)
    assert.equal(take?.error, undefined)
    assert.equal(s.state.recording, false)
    assert.equal(f.isRecording(), false, 'the audio service reports a stopped state')
    assert.equal(notices.length, 1)
    assert.equal(notices[0]!.reason, 'lock')
    assert.match(notices[0]!.message, /locked/)
    // not plaintext: the sample pattern (float32 0.3) is absent from every file under the profile root
    const pattern = Buffer.from(new Float32Array([0.3, 0.3, 0.3, 0.3]).buffer)
    for (const p of files(root)) assert.equal(readFileSync(p).includes(pattern), false, `plaintext in ${path.basename(p)}`)
    // recoverable once unlocked again
    const again: Protection = { protected: true, domain: DOMAIN, key: () => null }
    void again
    const listed = await store.scan()
    assert.equal(listed.length, 1, 'offered for recovery')
    assert.equal(listed[0]!.locked, true, 'it cannot be read while locked')
    assert.equal(listed[0]!.tracks[0]!.frames, 0, 'locked: nothing readable without the key')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('lock: every queued frame is on disk and readable after unlock (no loss, no repeat)', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-lock-'))
  try {
    const key = randomBytes(32)
    const live = Buffer.from(key)
    let locked = false
    const protection = (): Protection => ({ protected: true, domain: DOMAIN, key: () => (locked ? null : live) })
    const store = new RecordingStore(root, protection)
    const f = fake(10000, 0.25)
    const s = new RecordingSession(f.svc, { available: () => true, capture: { store, sampleRate: () => 48000, mediaDir: path.join(tmpdir(), 'mm-rec-media-test') } })
    await s.configure([[0]])
    await s.setTrack(0, { armed: true })
    await s.start()
    const stopping = s.safeStop('lock')
    locked = true
    live.fill(0)
    await stopping
    locked = false
    live.set(key) // unlocked again
    const t = await store.readTrack(s.lastTake!.id, 0)
    assert.equal(t?.samples.length, 10000)
    assert.ok(t!.samples.every((x) => x === 0.25))
    assert.equal((await store.scan()).length, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('device disconnect (simulated event): recording stops, data kept recoverable, notice raised', async () => {
  const { root, store, s, f, notices } = await setup(false, 5000, 0.5)
  try {
    await s.start()
    f.event({ type: 'event', name: 'deviceState', data: { state: 'disconnected' } } as unknown as AudioEvent)
    await new Promise((r) => setTimeout(r, 150))
    assert.equal(s.state.recording, false)
    assert.equal(s.lastTake?.stoppedBy, 'device')
    assert.equal(notices[0]?.reason, 'device')
    const listed = await store.scan()
    assert.equal(listed.length, 1)
    assert.equal(listed[0]!.tracks[0]!.frames, 5000)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('logout stops a take with its own notice; a second stop and an idle stop are harmless', async () => {
  const { root, s, notices } = await setup(false, 100, 0.1)
  try {
    assert.equal(await s.safeStop('logout'), null, 'nothing recording: no-op')
    await s.start()
    const [a, b] = await Promise.all([s.safeStop('logout'), s.safeStop('lock')])
    assert.equal(a?.stoppedBy, 'logout')
    assert.equal(b?.stoppedBy, 'logout')
    assert.equal(notices.length, 1)
    assert.match(notices[0]!.message, /signed out/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('quit waits for captured audio to be recoverable', async () => {
  const { root, store, s } = await setup(false, 5000, 0.25)
  try {
    await s.start()
    await s.safeStop('quit')
    assert.equal(s.lastTake?.stoppedBy, 'quit')
    assert.equal((await store.scan())[0]?.tracks[0]?.frames, 5000)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('waveform cache by content hash: encrypted store holds no plaintext outline; locked area still returns peaks', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-peaks-'))
  try {
    const key = randomBytes(32)
    let held: Buffer | null = key
    const samples = new Float32Array(4096).map((_, i) => (i % 2 ? 0.5 : -0.5))
    let loads = 0
    const load = async () => { loads++; return { samples, channels: 1 } }
    const enc = encryptedPeakStore(path.join(root, 'waves'), DOMAIN, () => held)
    const hash = 'deadbeefcafe0123'
    const a = await getContentPeaks(enc, hash, 48000, load)
    const b = await getContentPeaks(enc, hash, 48000, load)
    assert.equal(loads, 1, 'second call is a cache hit')
    assert.deepEqual(Array.from(b.data), Array.from(a.data))
    // the stored file is sealed: the magic of the plain peak format is not visible
    for (const p of files(root)) assert.equal(readFileSync(p).includes(Buffer.from('MMPK1')), false)
    held = null
    const c = await getContentPeaks(enc, hash, 48000, load)
    assert.equal(c.totalFrames, 4096, 'locked: computed again, nothing written')
    assert.equal(files(root).length, 1)
    // plain store is keyed by content too
    const plain = plainPeakStore(path.join(root, 'plain'))
    await getContentPeaks(plain, hash, 48000, load)
    assert.equal(files(path.join(root, 'plain')).length, 1)
    await assert.rejects(() => getContentPeaks(plain, '../x', 48000, load))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
