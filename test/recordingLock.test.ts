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
import { APP_DOMAIN } from '../src/main/keyring'
import { cryptoBackend, RevokedError, type KeyHandle } from '../src/main/vault/cryptoBackend'
import { setDataDir, setSealer } from '../src/main/platform'
import { __resetForTests, __settled, getDataKey, initSecurity, isLocked, lock as lockSecurity, setPrimary, setEncrypted, unlock } from '../src/main/security'

const DOMAIN = 'ab'.repeat(16)

test('actual security lock seals every queued app-vault recording frame while ordinary key access is already denied', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-lock-security-recording-'))
  let session: RecordingSession | undefined, stopping: Promise<unknown> | undefined, borrowed: Buffer | null = null
  setDataDir(root); setSealer({ available: () => true, seal: text => Buffer.from('sealed:' + text), unseal: bytes => bytes.toString().slice(7) })
  __resetForTests()
  initSecurity({
    onChange: () => {}, onWipe: async () => {}, encryptAll: async () => {}, decryptAll: async () => {},
    beforeLock: flushKey => {
      const recordingFlushKey = flushKey as Buffer | null // JS path: always a raw Buffer
      assert.equal(isLocked(), true); assert.equal(getDataKey(), null)
      assert.ok(recordingFlushKey?.some(byte => byte !== 0)); borrowed = recordingFlushKey
      stopping = session?.safeStop('lock', { domain: APP_DOMAIN, key: recordingFlushKey! })
    }
  })
  try {
    assert.equal((await setPrimary('', 'password', 'recording test password')).ok, true)
    assert.equal((await setEncrypted('recording test password', true)).ok, true)
    const store = new RecordingStore(path.join(root, 'recordings'), () => ({ protected: true, domain: APP_DOMAIN, key: getDataKey }))
    const f = fake(20000, 0.125)
    session = new RecordingSession(f.svc, { available: () => true, capture: { store, sampleRate: () => 48000, mediaDir: path.join(root, 'media') } })
    await session.configure([[0]]); await session.setTrack(0, { armed: true }); assert.equal((await session.start()).ok, true)
    lockSecurity(); await stopping
    assert.ok(borrowed && (borrowed as Buffer).every(byte => byte === 0), 'borrowed live key is zeroed after the synchronous hook')
    assert.equal(isLocked(), true); assert.equal(getDataKey(), null); assert.equal(f.isRecording(), false)
    assert.equal(session.lastTake?.error, undefined, 'final queued frames must seal even though ordinary vault access is revoked')
    assert.equal((await store.scan())[0].locked, true)
    // lock() queues atomic vault/log persistence independently of the recorder.
    // Keep immediate key/recording assertions above, then wait for that existing
    // queue before enumerating files: rename can remove a listed *.tmp meanwhile.
    await __settled()
    assert.equal(isLocked(), true); assert.equal(getDataKey(), null)
    const pattern = Buffer.from(new Float32Array([0.125, 0.125, 0.125, 0.125]).buffer)
    for (const file of files(root)) assert.equal(readFileSync(file).includes(pattern), false)
    assert.equal((await unlock('primary', 'recording test password')).ok, true)
    const recovered = await store.readTrack(session.lastTake!.id, 0)
    assert.equal(recovered?.samples.length, 20000); assert.ok(recovered!.samples.every(value => value === 0.125))
  } finally {
    await __settled(); __resetForTests(); setSealer(null)
    const resolved = path.resolve(root)
    assert.equal(path.dirname(resolved).toLowerCase(), path.resolve(tmpdir()).toLowerCase()); assert.ok(path.basename(resolved).startsWith('mm-lock-security-recording-'))
    rmSync(resolved, { recursive: true, force: true })
  }
})

test('writer-only lock fallback cannot pin another domain or keep its copy after close', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-lock-domain-flush-')), key = randomBytes(32)
  let available = true
  const store = new RecordingStore(root, () => ({ protected: true, domain: DOMAIN, key: () => available ? key : null }))
  const writer = await store.begin({ sampleRate: 48000, channels: [1], startPosition: 0 })
  try {
    available = false
    const lease = () => (writer as unknown as { pinned: KeyHandle | null }).pinned
    writer.pinKey({ domain: APP_DOMAIN, key })
    assert.equal(lease(), null, 'a flush key for another domain must not be pinned')
    await assert.rejects(writer.write(0, 0, new Float32Array([0.125])), /locked/)
    writer.pinKey({ domain: DOMAIN, key: Buffer.alloc(3) })
    assert.equal(lease(), null, 'a malformed flush key must not be pinned')
    await assert.rejects(writer.write(0, 0, new Float32Array([0.125])), /locked/)
    writer.pinKey({ domain: DOMAIN, key })
    const handle = lease()
    assert.ok(handle, 'the matching domain flush key is leased')
    assert.equal(handle.domainId, DOMAIN)
    assert.equal(cryptoBackend.isLive(handle), true)
    // The lease must be a private copy of the key bytes, not the caller's buffer.
    const slot = (cryptoBackend as unknown as { cur: { slots: Map<number, { key: Buffer }> } }).cur.slots.get(handle.h)
    assert.ok(slot); const copy = slot.key
    assert.notEqual(copy, key); assert.ok(copy.equals(key))
    await writer.write(0, 0, new Float32Array([0.125]))
    await writer.abandon()
    assert.equal(lease(), null, 'the writer drops its lease on close')
    assert.equal(cryptoBackend.isLive(handle), false, 'the backend released the lease')
    assert.throws(() => cryptoBackend.sealDirect(handle, Buffer.alloc(12), Buffer.from('x')), RevokedError)
    assert.ok(copy.every(byte => byte === 0), 'the leased key copy is wiped on release'); assert.ok(key.some(byte => byte !== 0), 'the caller key is untouched')
  } finally {
    await writer.abandon(); key.fill(0)
    const resolved = path.resolve(root)
    assert.equal(path.dirname(resolved).toLowerCase(), path.resolve(tmpdir()).toLowerCase()); assert.ok(path.basename(resolved).startsWith('mm-lock-domain-flush-'))
    rmSync(resolved, { recursive: true, force: true })
  }
})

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
    for (let retry = 0; retry < 2; retry++) assert.match((await s.safeStop('project'))?.error ?? '', /dropped recording frames/, 'closed failed take must still report its failure on repeated project-key removal attempts')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('project stop refuses failed native acknowledgement, shares concurrent failure and permits a safe retry', async () => {
  const { root, store, s, f, notices } = await setup(true, 20000, 0.3)
  const request = f.svc.request.bind(f.svc)
  try {
    assert.equal((await s.start()).ok, true)
    f.svc.request = async req => req.type === 'recStop' ? { type: 'reply', id: 1, ok: false, error: 'injected failed stop' } : request(req)
    const first = s.safeStop('project'), second = s.safeStop('project')
    await Promise.all([assert.rejects(first, /did not confirm/), assert.rejects(second, /did not confirm/)])
    assert.equal(f.isRecording(), true); assert.equal(s.hasOpenTake, true)
    assert.equal(notices.length, 0, 'failed stop never claims capture was saved/stopped')
    f.svc.request = request
    const take = await s.safeStop('project')
    assert.equal(f.isRecording(), false); assert.equal(take?.error, undefined)
    assert.equal((await store.readTrack(take!.id, 0))?.samples.length, 20000)
  } finally { f.svc.request = request; await s.safeStop('quit'); rmSync(root, { recursive: true, force: true }) }
})

test('profile lock joining a failed project stop retries the stronger stop with the already-pinned key', async () => {
  const { root, key, s, f, lock } = await setup(true, 20000, 0.3)
  const savedKey = Buffer.from(key), request = f.svc.request.bind(f.svc)
  let release!: () => void, calls = 0
  try {
    assert.equal((await s.start()).ok, true)
    f.svc.request = async req => {
      if(req.type === 'recStop' && ++calls === 1) { await new Promise<void>(resolve => { release = resolve }); return { type: 'reply', id: 1, ok: false, error: 'injected failed project stop' } }
      return request(req)
    }
    const projectStop = s.safeStop('project')
    const locked = s.safeStop('lock')
    lock(); release()
    await assert.rejects(projectStop, /did not confirm/)
    const take = await locked
    assert.equal(f.isRecording(), false); assert.equal(take?.error, undefined); assert.equal(take?.stoppedBy, 'lock')
    const recovered = new RecordingStore(root, () => ({ protected: true, domain: DOMAIN, key: () => savedKey }))
    assert.equal((await recovered.readTrack(take!.id,0))?.samples.length,20000)
  } finally { f.svc.request = request; await s.safeStop('quit'); savedKey.fill(0); rmSync(root, { recursive: true, force: true }) }
})

test('project close stops and retains encrypted capture with its own truthful recovery notice', async () => {
  const { root, store, s, f, notices } = await setup(true, 20000, 0.3)
  try {
    assert.equal((await s.start()).ok, true)
    const take = await s.safeStop('project')
    assert.equal(take?.stoppedBy, 'project'); assert.equal(take?.error, undefined)
    assert.equal(take?.recoverable, true); assert.equal(f.isRecording(), false)
    assert.equal(notices[0]?.reason, 'project'); assert.match(notices[0]?.message ?? '', /original project/)
    assert.doesNotMatch(notices[0]?.message ?? '', /profile was locked/)
    const audio = await store.readTrack(take!.id, 0)
    assert.equal(audio?.samples.length, 20000)
    assert.ok(audio!.samples.every(sample => sample === Math.fround(0.3)))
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
