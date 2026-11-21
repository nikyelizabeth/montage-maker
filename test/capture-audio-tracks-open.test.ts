import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureAudioSession } from '../src/main/captureAudioTracks'
import { CaptureController } from '../src/main/captureController'
import { createCaptureHandlers } from '../src/main/captureIpc'
import type { Protection } from '../src/main/recordingStore'
import { openCaptureAudio, type AudioSource } from '../src/shared/captureAudioTracks'

const src = (id: string, kind: AudioSource['kind']): AudioSource => ({ id, kind, label: id, grant: 'granted' })
const PLAIN: Protection = { protected: false }

async function fixture() {
  const store = new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-capaud-open-')), () => PLAIN)
  const owner = await store.begin('Screen')
  await owner.finish()
  const s = await CaptureAudioSession.begin(store, owner.id, [src('sys', 'system'), src('mic', 'mic')], { mixed: true })
  for (let i = 0; i < 10; i++) {
    s.offer('t0', { data: randomBytes(32), startMs: i * 100, endMs: i * 100 + 100 })
    s.offer('t1', { data: randomBytes(32), startMs: 12 + i * 100, endMs: 12 + i * 100 + 88 })
    s.offer('t2', { data: randomBytes(32), startMs: i * 100, endMs: i * 100 + 100 })
  }
  await s.finish()
  return (await store.loadAudioManifest(owner.id))!
}

test('Video Studio opens one lane per track with offsets; mixed lane muted', async () => {
  const lanes = openCaptureAudio(await fixture(), 'video')
  assert.deepEqual(lanes.map((l) => [l.studio, l.kind, l.startSec, l.muted]), [['video', 'system', 0, false], ['video', 'mic', 0.012, false], ['video', 'mixed', 0, true]])
  assert.equal(new Set(lanes.map((l) => l.captureId)).size, 3)
  assert.equal(lanes[0]!.startBeat, undefined)
})

test('capture:audio-open IPC returns lanes, validates input, refuses when the flag is off', async () => {
  const store = new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-capaud-ipc-')), () => PLAIN)
  const owner = await store.begin('Screen')
  await owner.finish()
  const s = await CaptureAudioSession.begin(store, owner.id, [src('sys', 'system')])
  s.offer('t0', { data: randomBytes(32), startMs: 0, endMs: 100 })
  await s.finish()
  let enabled = true
  const h = createCaptureHandlers({ controller: new CaptureController(store), enabled: () => enabled, brokerSource: async () => null, scan: () => store.scan(), discard: (id) => store.discardCapture(id), loadAudioManifest: (id) => store.loadAudioManifest(id) })
  const open = h['capture:audio-open']
  const lanes = (await open(null, owner.id, 'music', 90)) as Array<{ studio: string; startBeat?: number }>
  assert.equal(lanes.length, 1)
  assert.equal(lanes[0]!.studio, 'music')
  await assert.rejects(async () => open(null, '../x', 'video'), /Invalid/)
  await assert.rejects(async () => open(null, owner.id, 'other'), /Invalid/)
  await assert.rejects(async () => open(null, owner.id, 'music'), /tempo/)
  await assert.rejects(async () => open(null, 'a'.repeat(32), 'video'), /no separate audio/)
  enabled = false
  await assert.rejects(async () => open(null, owner.id, 'video'), /not available/)
})

test('Music Studio opens the same lanes with beat positions at the project tempo', async () => {
  const m = await fixture()
  const lanes = openCaptureAudio(m, 'music', { bpm: 120 })
  assert.deepEqual(lanes.map((l) => [l.kind, l.muted]), [['system', false], ['mic', false], ['mixed', true]])
  assert.ok(Math.abs(lanes[1]!.startBeat! - 0.024) < 1e-9)
  assert.deepEqual(lanes.map((l) => l.trackId), openCaptureAudio(m, 'video').map((l) => l.trackId))
  assert.throws(() => openCaptureAudio(m, 'music'), /tempo/)
  assert.throws(() => openCaptureAudio(m, 'music', { bpm: 0 }), /tempo/)
})
