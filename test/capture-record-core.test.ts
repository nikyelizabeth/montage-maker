import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, appendFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { CaptureStore } from '../src/main/captureStore'
import type { Protection } from '../src/main/recordingStore'
import { indicatorFor, newSession, reduceCapture, validateSource, type CaptureSource } from '../src/shared/capture'

const nullSrc = (over: Partial<CaptureSource> = {}): CaptureSource => ({ id: 'null:1', kind: 'null', label: 'Null device', grant: 'granted', ...over })
const tmp = () => mkdtemp(path.join(tmpdir(), 'mm-cap-'))
const PLAIN: Protection = { protected: false }

test('start needs an explicit user action and a granted source', () => {
  const s0 = newSession()
  assert.equal(reduceCapture(s0, { type: 'start', source: nullSrc(), userInitiated: false }).state, 'idle')
  assert.equal(reduceCapture(s0, { type: 'start', source: nullSrc({ grant: 'revoked' }), userInitiated: true }).state, 'idle')
  const s1 = reduceCapture(s0, { type: 'start', source: nullSrc(), userInitiated: true })
  assert.equal(s1.state, 'recording')
  assert.deepEqual(indicatorFor(s1), { visible: true, label: 'Recording Null device', stopEnabled: true, paused: false })
})

test('revoked or disconnected source pauses with a notice; resume never switches source; stop always works', () => {
  let s = reduceCapture(newSession(), { type: 'start', source: nullSrc(), userInitiated: true })
  s = reduceCapture(s, { type: 'grant', grant: 'disconnected' })
  assert.equal(s.state, 'paused')
  assert.match(s.notice ?? '', /disconnected/)
  assert.equal(indicatorFor(s).stopEnabled, true)
  assert.equal(reduceCapture(s, { type: 'resume', source: nullSrc({ id: 'null:2' }) }).state, 'paused')
  assert.equal(reduceCapture(s, { type: 'resume', source: nullSrc({ grant: 'revoked' }) }).state, 'paused')
  assert.equal(reduceCapture(s, { type: 'resume', source: nullSrc() }).state, 'recording')
  assert.equal(reduceCapture(s, { type: 'stop' }).state, 'stopped')
  assert.equal(indicatorFor(reduceCapture(s, { type: 'stop' })).visible, false)
})

test('pause is refused for sources that cannot pause; region must lie inside its parent', () => {
  const s = reduceCapture(newSession(false), { type: 'start', source: nullSrc(), userInitiated: true })
  assert.equal(reduceCapture(s, { type: 'pause' }).state, 'recording')
  const region = nullSrc({ kind: 'region', parent: 'm1', rect: { x: 0, y: 0, width: 200, height: 100 } })
  assert.equal(validateSource(region, { x: 0, y: 0, width: 1920, height: 1080 }), null)
  assert.match(validateSource(region, { x: 0, y: 0, width: 100, height: 100 }) ?? '', /outside/)
  assert.match(validateSource({ ...region, rect: { x: 0, y: 0, width: 0, height: 5 } }) ?? '', /size/)
})

test('plain capture: chunks flushed, recovery after a cut-off tail keeps every complete chunk and deletes nothing', async () => {
  const root = await tmp()
  try {
    const store = new CaptureStore(root, () => PLAIN)
    const w = await store.begin('Null device')
    for (let i = 0; i < 5; i++) await w.write(new Uint8Array(100).fill(i))
    await w.abandon() // crash: never marked stopped
    const dir = path.join(root, w.id)
    await appendFile(path.join(dir, 's0.mmcap'), Buffer.from([9, 9, 9])) // torn record
    const [scan] = await store.scan()
    assert.equal(scan!.journal?.state, 'recording')
    assert.equal(scan!.segments[0]!.chunks, 5)
    assert.equal(scan!.segments[0]!.bytes, 500)
    assert.equal(scan!.segments[0]!.damagedBytes, 3)
    assert.ok(scan!.problems.some((p) => /damaged tail/.test(p)))
    assert.deepEqual((await readdir(dir)).sort(), ['capture.json', 's0.mmcap']) // nothing removed or rewritten
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('pause/resume opens a new segment; finish records the chunk count', async () => {
  const root = await tmp()
  try {
    const store = new CaptureStore(root, () => PLAIN)
    const w = await store.begin('Null device')
    await w.write(new Uint8Array(10))
    await w.pause()
    await w.resume()
    await w.write(new Uint8Array(10))
    const j = await w.finish()
    assert.equal(j.state, 'stopped')
    assert.equal(j.chunks, 2)
    const [scan] = await store.scan()
    assert.deepEqual(scan!.segments.map((s) => s.chunks), [1, 1])
    assert.deepEqual(scan!.problems, [])
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('protected capture: no plaintext on disk, locked profile refuses to record and scans as locked', async () => {
  const root = await tmp()
  try {
    const key = randomBytes(32)
    const domain = randomBytes(16).toString('hex')
    let live: Buffer | null = key
    const prot: Protection = { protected: true, domain, key: () => live }
    const store = new CaptureStore(root, () => prot)
    const w = await store.begin('Null device')
    const marker = Buffer.from('PLAINTEXT-MARKER-0123456789')
    await w.write(marker)
    await w.finish()
    const raw = await readFile(path.join(root, w.id, 's0.mmcap'))
    assert.equal(raw.includes(marker), false)
    const [scan] = await store.scan()
    assert.equal(scan!.segments[0]!.chunks, 1)
    assert.equal(scan!.segments[0]!.bytes, marker.length)
    live = null // lock
    await assert.rejects(store.begin('x'), /locked/)
    const [locked] = await store.scan()
    assert.equal(locked!.locked, true)
    assert.equal(locked!.segments[0]!.chunks, 1) // framing still verified, never decrypted while locked
    assert.equal(locked!.segments[0]!.bytes, 0)
  } finally { await rm(root, { recursive: true, force: true }) }
})
