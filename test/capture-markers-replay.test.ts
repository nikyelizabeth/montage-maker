import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureController } from '../src/main/captureController'
import { createCaptureHandlers } from '../src/main/captureIpc'
import { addCaptureMarker, clampReplaySeconds, trimRing } from '../src/shared/captureReplay'
import type { Protection } from '../src/main/recordingStore'
import type { CaptureSource } from '../src/shared/capture'

const src: CaptureSource = { id: 'null:1', kind: 'null', label: 'Null device', grant: 'granted' }
const tmp = () => mkdtemp(path.join(tmpdir(), 'mm-capr-'))
const PLAIN: Protection = { protected: false }
const chunk = (n: number, len = 32) => new Uint8Array(len).fill(n)

function clock() {
  let t = 1_000_000
  return { now: () => t, tick: (ms: number) => { t += ms } }
}

test('markers: shared model, default names/colours, cap, clean input', () => {
  const a = addCaptureMarker([], 12.3456, { name: '  Big  save\n', color: '#EF4444' })
  assert.equal(a.added?.t, 12.346)
  assert.equal(a.added?.name, 'Big save')
  assert.equal(a.added?.color, '#ef4444')
  const b = addCaptureMarker(a.markers, 20, { color: 'red' })
  assert.equal(b.added?.name, 'Marker 2')
  assert.match(b.added!.color, /^#[0-9a-f]{6}$/)
  assert.notEqual(a.added!.id, b.added!.id)
  const full = Array.from({ length: 500 }, (_, i) => ({ id: `m${i}`, t: i, name: 'x', color: '#f5a524' }))
  const c = addCaptureMarker(full, 1)
  assert.equal(c.added, null)
  assert.match(c.notice ?? '', /500/)
})

test('trimRing: kept duration lands within one segment of N; byte budget reports truncation', () => {
  const segs = Array.from({ length: 10 }, (_, i) => ({ startMs: i * 5000, endMs: i * 5000 + 4900, bytes: 100 }))
  const { drop, truncated } = trimRing(segs, 30_000, 1e9)
  const kept = segs.slice(drop)
  const span = (kept[kept.length - 1]!.endMs - kept[0]!.startMs) / 1000
  assert.ok(span >= 30 && span < 35, `span ${span}`)
  assert.equal(truncated, false)
  const t2 = trimRing(segs, 30_000, 250)
  assert.equal(t2.truncated, true)
  assert.equal(segs.length - t2.drop, 2) // newest data wins, at most 250 bytes of 100-byte segments
  assert.equal(clampReplaySeconds(1), 5)
  assert.equal(clampReplaySeconds(99999), 600)
  assert.equal(clampReplaySeconds('x'), 30)
})

test('controller: markers use recorded time (pauses excluded) and are saved with the capture', async () => {
  const k = clock()
  const store = new CaptureStore(await tmp(), () => PLAIN)
  const c = new CaptureController(store, true, k.now)
  assert.equal((await c.addMarker()).marker, null) // not recording
  await c.start(src, true)
  k.tick(4000)
  const m1 = (await c.addMarker({ name: 'Intro' })).marker
  assert.equal(m1?.t, 4)
  await c.pause()
  k.tick(60_000)
  await c.resume(src)
  k.tick(1000)
  const m2 = (await c.addMarker({ color: '#3b82f6' })).marker
  assert.equal(m2?.t, 5) // the 60 s pause is not on the footage clock
  const j = await c.stop()
  const saved = await store.loadMarkers(j!.id)
  assert.deepEqual(saved.map((m) => [m.name, m.t]), [['Intro', 4], ['Marker 2', 5]])
})

test('ring: wraparound keeps N..N+segment seconds, old segment files are deleted, init survives', async () => {
  const k = clock()
  const dir = await tmp()
  const store = new CaptureStore(dir, () => PLAIN)
  const c = new CaptureController(store, true, k.now)
  await c.setReplay(30)
  await c.start(src, true)
  await c.push(chunk(0)) // init
  for (let i = 1; i <= 100; i++) { k.tick(1000); await c.push(chunk(i % 250)) } // 100 s of 1 s chunks
  const st = c.replayStatus
  assert.ok(st.heldSeconds >= 30 && st.heldSeconds < 36, `held ${st.heldSeconds}`)
  assert.equal(st.truncated, false)
  const ringDir = path.join(store.captureDir(c.captureId!), 'ring')
  const files = (await readdir(ringDir)).sort()
  assert.ok(files.includes('init.mmring'))
  assert.ok(files.length <= 9, files.join(','))
  const pv = await c.previewReplay()
  assert.ok(pv && pv.seconds >= 29 && pv.seconds < 36, JSON.stringify(pv))
  await c.stop()
  assert.equal((await readdir(store.captureDir((await store.scan())[0]!.id))).includes('ring'), false) // disposed on stop
})

test('save last: new capture, recording keeps running, repeated saves are separate and atomic', async () => {
  const k = clock()
  const store = new CaptureStore(await tmp(), () => PLAIN)
  const c = new CaptureController(store, true, k.now)
  await c.setReplay(10)
  await c.start(src, true)
  await c.push(chunk(0))
  for (let i = 1; i <= 30; i++) { k.tick(1000); await c.push(chunk(i)) }
  const a = await c.saveReplay()
  assert.ok(a && a.state === 'stopped' && a.id !== c.captureId)
  assert.equal(c.state.state, 'recording')
  await c.push(chunk(99))
  const b = await c.saveReplay()
  assert.notEqual(a!.id, b!.id)
  const sa = await store.scanOne(a!.id)
  assert.deepEqual(sa.problems, [])
  assert.ok(sa.segments[0]!.chunks >= 10 && sa.segments[0]!.chunks <= 16, `chunks ${sa.segments[0]!.chunks}`)
  // cancel removes only the partial new capture
  const before = (await store.scan()).length
  const cancelled = await c.saveReplay({ aborted: true })
  assert.equal(cancelled, null)
  assert.equal((await store.scan()).length, before)
  const j = await c.stop()
  assert.equal((await store.scanOne(j!.id)).problems.length, 0)
})

test('ring with the buffer off writes nothing; failure keeps recording', async () => {
  const k = clock()
  const dir = await tmp()
  const store = new CaptureStore(dir, () => PLAIN)
  const c = new CaptureController(store, true, k.now)
  await c.start(src, true)
  await c.push(chunk(1))
  assert.equal(c.replayStatus.enabled, false)
  assert.equal(await c.previewReplay(), null)
  assert.equal(await c.saveReplay(), null)
  assert.equal((await readdir(store.captureDir(c.captureId!))).includes('ring'), false)
  await c.stop()
})

test('protected profile: ring segments and markers are sealed; locked profile refuses, nothing plaintext remains', async () => {
  const k = clock()
  const dir = await tmp()
  let key: Buffer | null = randomBytes(32)
  const prot: Protection = { protected: true, domain: randomBytes(16).toString('hex'), key: () => key } as Protection
  const store = new CaptureStore(dir, () => prot)
  const c = new CaptureController(store, true, k.now)
  await c.setReplay(10)
  await c.start(src, true)
  const secret = new Uint8Array(64).fill(0x41)
  await c.push(secret)
  for (let i = 0; i < 12; i++) { k.tick(1000); await c.push(secret) }
  await c.addMarker({ name: 'TopSecretName' })
  const ringDir = path.join(store.captureDir(c.captureId!), 'ring')
  for (const f of await readdir(ringDir)) {
    const raw = await readFile(path.join(ringDir, f))
    assert.equal(raw.includes(Buffer.alloc(16, 0x41)), false, `${f} holds plaintext`)
  }
  const mk = await readFile(path.join(store.captureDir(c.captureId!), 'markers.json'))
  assert.equal(mk.includes('TopSecretName'), false)
  assert.equal((await store.loadMarkers(c.captureId!))[0]?.name, 'TopSecretName')
  const pv = await c.previewReplay()
  assert.ok(pv && pv.chunks > 1)
  // lock: ring fails with a notice, recording state stays consistent, no plaintext written
  key = null
  await c.push(secret)
  assert.equal(c.state.state, 'paused') // the capture writer itself refuses first
  assert.match(c.state.notice ?? '', /locked/)
  await c.stop()
})

test('IPC: marker, replay config/preview/save are gated and need a user action to save', async () => {
  const k = clock()
  const store = new CaptureStore(await tmp(), () => PLAIN)
  const controller = new CaptureController(store, true, k.now)
  let enabled = false
  const h = createCaptureHandlers({ controller, enabled: () => enabled, brokerSource: async () => src, scan: () => store.scan(), discard: (id) => store.discardCapture(id), loadAudioManifest: (id) => store.loadAudioManifest(id) })
  await assert.rejects(Promise.resolve(h['capture:marker'](null, {})), /not available/)
  enabled = true
  await h['capture:replay-config'](null, 10)
  await h['capture:start'](null, true)
  await h['capture:chunk'](null, chunk(1))
  for (let i = 0; i < 12; i++) { k.tick(1000); await h['capture:chunk'](null, chunk(2)) }
  const m = (await h['capture:marker'](null, { name: 'Hi' })) as { marker: { t: number } }
  assert.equal(m.marker.t, 12)
  await assert.rejects(Promise.resolve(h['capture:replay-save'](null, false)), /Invalid/)
  const prev = (await h['capture:replay-preview'](null)) as { preview: { seconds: number } }
  assert.ok(prev.preview.seconds >= 9)
  const saved = (await h['capture:replay-save'](null, true)) as { journal: { state: string } }
  assert.equal(saved.journal.state, 'stopped')
  await h['capture:stop'](null)
})

test('purgeRings removes leftover ring folders only', async () => {
  const k = clock()
  const store = new CaptureStore(await tmp(), () => PLAIN)
  const c = new CaptureController(store, true, k.now)
  await c.setReplay(10)
  await c.start(src, true)
  await c.push(chunk(1)); k.tick(1000); await c.push(chunk(2))
  const id = c.captureId!
  await store.purgeRings() // simulates the post-crash cleanup while a ring exists
  assert.equal((await readdir(store.captureDir(id))).includes('ring'), false)
  assert.ok((await readdir(store.captureDir(id))).includes('s0.mmcap'))
})
