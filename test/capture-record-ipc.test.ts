import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureController } from '../src/main/captureController'
import { createCaptureHandlers, MAX_CHUNK_BYTES } from '../src/main/captureIpc'
import type { CaptureSource } from '../src/shared/capture'

const src: CaptureSource = { id: 'null:1', kind: 'null', label: 'Null device', grant: 'granted' }

async function setup(enabled = true, picked: CaptureSource | null = src) {
  const store = new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-capipc-')), () => ({ protected: false }))
  const controller = new CaptureController(store)
  const h = createCaptureHandlers({ controller, enabled: () => enabled, brokerSource: async () => picked, scan: () => store.scan(), discard: (id) => store.discardCapture(id), loadAudioManifest: (id) => store.loadAudioManifest(id) })
  return { h, store, controller }
}

test('flag off: every channel refuses and nothing is written', async () => {
  const { h, store } = await setup(false)
  for (const [name, fn] of Object.entries(h)) {
    await assert.rejects(Promise.resolve(fn(null, name === 'capture:start' ? true : new Uint8Array(4))), /not available/, name)
  }
  assert.deepEqual(await store.scan(), [])
})

test('null-device round trip through IPC: start, chunks, pause, resume, stop', async () => {
  const { h, store } = await setup()
  const started = (await h['capture:start'](null, true)) as { session: { state: string } }
  assert.equal(started.session.state, 'recording')
  await h['capture:chunk'](null, new Uint8Array(16).fill(1))
  await h['capture:pause'](null)
  await h['capture:resume'](null)
  await h['capture:chunk'](null, new Uint8Array(16).fill(2).buffer)
  const done = (await h['capture:stop'](null)) as { journal: { state: string; chunks: number; id: string } }
  assert.equal(done.journal.state, 'stopped')
  assert.equal(done.journal.chunks, 2)
  assert.deepEqual((await store.scanOne(done.journal.id)).problems, [])
})

test('start needs a user action and a picked source; cancelled picker stays idle', async () => {
  const a = await setup()
  assert.equal(((await a.h['capture:start'](null, false)) as { session: { state: string } }).session.state, 'idle')
  assert.equal(((await a.h['capture:start'](null, 'yes')) as { session: { state: string } }).session.state, 'idle')
  const b = await setup(true, null)
  assert.equal(((await b.h['capture:start'](null, true)) as { session: { state: string } }).session.state, 'idle')
  assert.equal(b.controller.captureId, null)
})

test('chunk payloads are validated', async () => {
  const { h } = await setup()
  await h['capture:start'](null, true)
  await assert.rejects(Promise.resolve(h['capture:chunk'](null, 'text')), /Invalid/)
  await assert.rejects(Promise.resolve(h['capture:chunk'](null, new Uint8Array(0))), /Invalid/)
  await assert.rejects(Promise.resolve(h['capture:chunk'](null, new Uint8Array(MAX_CHUNK_BYTES + 1))), /Invalid/)
})

test('interrupted capture is listed as recoverable and never deleted', async () => {
  const { h, store } = await setup()
  await h['capture:start'](null, true)
  await h['capture:chunk'](null, new Uint8Array(8))
  // simulate a crash: a fresh controller/handlers over the same store; the journal is still "recording"
  const h2 = createCaptureHandlers({ controller: new CaptureController(store), enabled: () => true, brokerSource: async () => src, scan: () => store.scan(), discard: (id) => store.discardCapture(id), loadAudioManifest: (id) => store.loadAudioManifest(id) })
  const list = (await h2['capture:recoverable'](null)) as { id: string }[]
  assert.equal(list.length, 1)
  assert.equal((await store.scan()).length, 1)
})

type Lib = { id: string; label: string; chunks: number; locked: boolean; protected: boolean }

test('Library lists only finished captures; a killed one stays recoverable, never in the Library', async () => {
  const { h, store } = await setup()
  await h['capture:start'](null, true)
  await h['capture:chunk'](null, new Uint8Array(8))
  const done = (await h['capture:stop'](null)) as { journal: { id: string } }
  await h['capture:start'](null, true)
  await h['capture:chunk'](null, new Uint8Array(8)) // killed here: never stopped
  const h2 = createCaptureHandlers({ controller: new CaptureController(store), enabled: () => true, brokerSource: async () => src, scan: () => store.scan(), discard: (id) => store.discardCapture(id), loadAudioManifest: (id) => store.loadAudioManifest(id) })
  const lib = (await h2['capture:library'](null)) as Lib[]
  assert.deepEqual(lib.map((l) => [l.id, l.chunks, l.label]), [[done.journal.id, 1, 'Null device']])
  const rec = (await h2['capture:recoverable'](null)) as { id: string }[]
  assert.equal(rec.length, 1)
  assert.notEqual(rec[0]!.id, done.journal.id)
})

test('discard needs an explicit request, a valid id and not the active capture', async () => {
  const { h, store, controller } = await setup()
  await h['capture:start'](null, true)
  const active = controller.captureId!
  await assert.rejects(Promise.resolve(h['capture:discard'](null, active, true)), /Stop the recording/)
  await h['capture:stop'](null)
  await assert.rejects(Promise.resolve(h['capture:discard'](null, active, false)), /Invalid/)
  await assert.rejects(Promise.resolve(h['capture:discard'](null, '../x', true)), /Invalid/)
  assert.equal((await store.scan()).length, 1)
  await h['capture:discard'](null, active, true)
  assert.equal((await store.scan()).length, 0)
})

test('locked profile: protected capture is listed as locked, not readable, and not deleted', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'mm-capipc-'))
  const key = randomBytes(32)
  const domain = randomBytes(16).toString('hex')
  let live: Buffer | null = key
  const store = new CaptureStore(root, () => ({ protected: true, domain, key: () => live }))
  const h = createCaptureHandlers({ controller: new CaptureController(store), enabled: () => true, brokerSource: async () => src, scan: () => store.scan(), discard: (id) => store.discardCapture(id), loadAudioManifest: (id) => store.loadAudioManifest(id) })
  await h['capture:start'](null, true)
  await h['capture:chunk'](null, new Uint8Array(8))
  await h['capture:stop'](null)
  live = null // profile locked
  const lib = (await h['capture:library'](null)) as Lib[]
  assert.equal(lib.length, 1)
  assert.equal(lib[0]!.locked, true)
  assert.equal(lib[0]!.protected, true)
  assert.equal((await store.scan()).length, 1)
})
