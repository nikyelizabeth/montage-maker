import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureAudioSession } from '../src/main/captureAudioTracks'
import type { Protection } from '../src/main/recordingStore'
import { BoundedChunkQueue, measureSync, planTracks, studioLayout, type AudioSource } from '../src/shared/captureAudioTracks'

const src = (id: string, kind: AudioSource['kind'], grant: AudioSource['grant'] = 'granted'): AudioSource => ({ id, kind, label: id, grant })
const tmp = () => mkdtemp(path.join(tmpdir(), 'mm-capaud-'))
const PLAIN: Protection = { protected: false }

test('planTracks: grants gate each source, order is system/mic/app, mixed only with 2+ stems', () => {
  const p = planTracks([src('m', 'mic'), src('a', 'app', 'revoked'), src('s', 'system'), src('x', 'mic', 'unsupported')], { mixed: true })
  assert.deepEqual(p.tracks.map((t) => [t.id, t.kind]), [['t0', 'system'], ['t1', 'mic'], ['t2', 'mixed']])
  assert.deepEqual(p.tracks[2]!.sources, ['s', 'm'])
  assert.equal(p.skipped.length, 2)
  assert.match(p.skipped.find((s) => s.source === 'a')!.reason, /revoked/)
  assert.match(p.skipped.find((s) => s.source === 'x')!.reason, /not supported/)
  assert.equal(planTracks([src('s', 'system')], { mixed: true }).tracks.length, 1)
  assert.equal(planTracks([src('s', 'system'), src('s', 'mic')]).skipped.length, 1)
})

test('BoundedChunkQueue never blocks: a full queue drops and counts', () => {
  const q = new BoundedChunkQueue<number>(2)
  assert.deepEqual([q.push(1), q.push(2), q.push(3)], [true, true, false])
  assert.equal(q.droppedCount, 1)
  assert.equal(q.shift(), 1)
  assert.equal(q.push(4), true)
})

test('measureSync: within tolerance passes, offset beyond it or drops are reported', () => {
  const ok = measureSync([{ trackId: 't0', firstMs: 0, lastMs: 10000 }, { trackId: 't1', firstMs: 8, lastMs: 9995 }])
  assert.equal(ok.ok, true)
  assert.equal(ok.offsetsMs['t1'], 8)
  const bad = measureSync([{ trackId: 't0', firstMs: 0, lastMs: 10000 }, { trackId: 't1', firstMs: 45, lastMs: 10000, dropped: 3 }])
  assert.equal(bad.ok, false)
  assert.equal(bad.problems.length, 2)
})

test('session: separate tracks on disk, manifest round-trips, lanes open intact with offsets, mixed starts muted', async () => {
  const root = await tmp()
  const store = new CaptureStore(root, () => PLAIN)
  const owner = await store.begin('Screen')
  await owner.finish()
  const sources = [src('sys', 'system'), src('mic', 'mic'), src('gone', 'app', 'disconnected')]
  const s = await CaptureAudioSession.begin(store, owner.id, sources, { mixed: true })
  assert.equal(s.skipped.length, 1)
  assert.equal(s.tracks.length, 3)
  // Synthetic sync fixture: 10 x 100 ms chunks per stem; mic starts 12 ms late.
  for (let i = 0; i < 10; i++) {
    assert.equal(s.offer('t0', { data: randomBytes(64), startMs: i * 100, endMs: i * 100 + 100 }), true)
    assert.equal(s.offer('t1', { data: randomBytes(64), startMs: 12 + i * 100, endMs: 12 + i * 100 + 88 }), true)
    assert.equal(s.offer('t2', { data: randomBytes(64), startMs: i * 100, endMs: i * 100 + 100 }), true)
  }
  const { manifest, sync } = await s.finish()
  assert.equal(sync.ok, true, sync.problems.join(' '))
  assert.equal(sync.offsetsMs['t1'], 12)
  const loaded = await store.loadAudioManifest(owner.id)
  assert.deepEqual(loaded, manifest)
  const lanes = studioLayout(loaded!)
  assert.deepEqual(lanes.map((l) => [l.kind, l.offsetMs, l.muted]), [['system', 0, false], ['mic', 12, false], ['mixed', 0, true]])
  for (const t of manifest.tracks) {
    const scan = await store.scanOne(t.captureId)
    assert.equal(scan.journal?.state, 'stopped')
    assert.equal(scan.segments[0]!.chunks, 10)
  }
  assert.equal(new Set(manifest.tracks.map((t) => t.captureId)).size, 3)
})

test('session: a slow writer drops (never blocks) and sync reports the loss', async () => {
  const root = await tmp()
  const store = new CaptureStore(root, () => PLAIN)
  const owner = await store.begin('Screen')
  await owner.finish()
  const s = await CaptureAudioSession.begin(store, owner.id, [src('sys', 'system')], { queueChunks: 2 })
  const results = [0, 1, 2, 3].map((i) => s.offer('t0', { data: new Uint8Array(8), startMs: i * 10, endMs: i * 10 + 10 }))
  assert.deepEqual(results, [true, true, false, false])
  const { sync } = await s.finish()
  assert.equal(sync.ok, false)
  assert.match(sync.problems[0]!, /lost 2 chunk/)
})

test('protected profile: tracks and manifest are sealed, a locked profile refuses and writes nothing plain', async () => {
  const root = await tmp()
  const key = randomBytes(32)
  let locked = false
  const prot = (): Protection => ({ protected: true, domain: 'a'.repeat(32), key: () => (locked ? null : (key as never)) }) as Protection
  const store = new CaptureStore(root, prot)
  const owner = await store.begin('Screen')
  await owner.finish()
  const s = await CaptureAudioSession.begin(store, owner.id, [src('sys', 'system'), src('mic', 'mic')])
  const secret = Buffer.from('PLAINTEXT-MARKER-AUDIO')
  s.offer('t0', { data: secret, startMs: 0, endMs: 10 })
  s.offer('t1', { data: secret, startMs: 0, endMs: 10 })
  const { manifest } = await s.finish()
  for (const d of await readdir(root)) {
    for (const f of await readdir(path.join(root, d))) {
      assert.equal((await readFile(path.join(root, d, f))).includes(secret), false, `${d}/${f} must not hold plaintext`)
    }
  }
  assert.deepEqual(await store.loadAudioManifest(owner.id), manifest)
  locked = true
  assert.equal(await store.loadAudioManifest(owner.id), null)
  await assert.rejects(() => CaptureAudioSession.begin(store, owner.id, [src('sys', 'system')]), /locked/)
  await assert.rejects(() => store.saveAudioManifest(owner.id, manifest), /locked/)
})
