import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureController } from '../src/main/captureController'
import type { Protection } from '../src/main/recordingStore'
import type { CaptureSource } from '../src/shared/capture'

const src: CaptureSource = { id: 'null:1', kind: 'null', label: 'Null device', grant: 'granted' }
const tmp = () => mkdtemp(path.join(tmpdir(), 'mm-capc-'))
const PLAIN: Protection = { protected: false }
const chunk = (n: number) => new Uint8Array(32).fill(n)

test('null-device session: start, push, pause drops chunks, resume, stop keeps all recorded chunks', async () => {
  const store = new CaptureStore(await tmp(), () => PLAIN)
  const c = new CaptureController(store)
  await c.start(src, true)
  await c.push(chunk(1)); await c.push(chunk(2))
  await c.pause()
  await c.push(chunk(9)) // ignored while paused
  await c.resume(src)
  await c.push(chunk(3))
  const j = await c.stop()
  assert.equal(j?.state, 'stopped')
  assert.equal(j?.chunks, 3)
  assert.equal(c.indicator.visible, false)
  const scan = await store.scanOne(j!.id)
  assert.deepEqual(scan.problems, [])
  assert.equal(scan.segments.reduce((n, s) => n + s.chunks, 0), 3)
})

test('never starts without a user action or a granted source', async () => {
  const c = new CaptureController(new CaptureStore(await tmp(), () => PLAIN))
  assert.equal((await c.start(src, false)).state, 'idle')
  assert.equal((await c.start({ ...src, grant: 'revoked' }, true)).state, 'idle')
  assert.equal(c.captureId, null)
})

test('disconnect pauses with a notice; recorded data stays and stop still finishes', async () => {
  const store = new CaptureStore(await tmp(), () => PLAIN)
  const c = new CaptureController(store)
  await c.start(src, true)
  await c.push(chunk(1))
  const s = await c.setGrant('disconnected')
  assert.equal(s.state, 'paused')
  assert.match(s.notice ?? '', /disconnected/)
  const j = await c.stop()
  assert.equal(j?.chunks, 1)
})

test('locked protected profile refuses to start and writes nothing plain', async () => {
  const dir = await tmp()
  let key: Buffer | null = null
  const prot: Protection = { protected: true, domain: randomBytes(16).toString('hex'), key: () => key } as Protection
  const store = new CaptureStore(dir, () => prot)
  const c = new CaptureController(store)
  const s = await c.start(src, true)
  assert.equal(s.state, 'idle')
  assert.match(s.notice ?? '', /locked/)
  assert.deepEqual(await store.scan(), [])
})

test('key lost mid-recording pauses the session and keeps earlier chunks', async () => {
  let key: Buffer | null = randomBytes(32)
  const prot: Protection = { protected: true, domain: randomBytes(16).toString('hex'), key: () => key } as Protection
  const store = new CaptureStore(await tmp(), () => prot)
  const c = new CaptureController(store)
  await c.start(src, true)
  await c.push(chunk(1))
  key = null
  await c.push(chunk(2))
  assert.equal(c.state.state, 'paused')
  assert.match(c.state.notice ?? '', /locked/)
  assert.equal(c.indicator.stopEnabled, true)
  const j = await c.stop()
  assert.equal(j?.chunks, 1)
})
