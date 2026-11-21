import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureController } from '../src/main/captureController'
import { applyQuickTrim, undoQuickTrim } from '../src/main/captureTrimApply'
import {
  CAPTURE_TRIM_MIN_SEC,
  clampTrimWindow,
  popTrimUndo,
  previewQuickTrim,
  pushTrimUndo,
  segmentRangeForTrim,
  validateQuickTrim
} from '../src/shared/captureTrim'
import {
  CAPTURE_PARITY_MATRIX,
  captureCapabilityRegister,
  captureParityLabel,
  captureParityNotice,
  captureParityRows
} from '../src/shared/captureParity'
import type { Protection } from '../src/main/recordingStore'
import type { CaptureSource } from '../src/shared/capture'

const src: CaptureSource = { id: 'null:1', kind: 'null', label: 'Null device', grant: 'granted' }
const tmp = () => mkdtemp(path.join(tmpdir(), 'mm-captrim-'))
const PLAIN: Protection = { protected: false }

test('validateQuickTrim: clamps, refuses sub-minimum, marks protected', () => {
  const id = randomBytes(16).toString('hex')
  const bad = validateQuickTrim({
    sourceId: id,
    sourceDurationSec: 10,
    inSec: 0,
    outSec: 0.5,
    protected: false,
    sourceLabel: 'Demo'
  })
  assert.equal(bad.ok, false)
  assert.match((bad as { notice: string }).notice, new RegExp(String(CAPTURE_TRIM_MIN_SEC)))

  const ok = validateQuickTrim({
    sourceId: id,
    sourceDurationSec: 20,
    inSec: 18,
    outSec: 5,
    protected: true,
    sourceLabel: ' Demo '
  })
  assert.equal(ok.ok, true)
  if (!ok.ok) return
  assert.equal(ok.recipe.inSec, 5)
  assert.equal(ok.recipe.outSec, 18)
  assert.equal(ok.recipe.protected, true)
  assert.equal(ok.recipe.label, 'Demo (trimmed)')

  const { clamped } = clampTrimWindow(-2, 99, 10)
  assert.equal(clamped, true)
  assert.deepEqual(clampTrimWindow(1, 9, 10), { inSec: 1, outSec: 9, clamped: false })
})

test('previewQuickTrim and segmentRangeForTrim are honest', () => {
  const id = randomBytes(16).toString('hex')
  const p = previewQuickTrim({
    sourceId: id,
    sourceDurationSec: 10,
    inSec: -1,
    outSec: 12,
    protected: false,
    sourceLabel: 'A'
  })
  assert.ok(!('ok' in p))
  if ('ok' in p) return
  assert.equal(p.inSec, 0)
  assert.equal(p.outSec, 10)
  assert.match(p.notice ?? '', /limited/)

  assert.equal(segmentRangeForTrim(0, 10, 0, 5), null)
  assert.deepEqual(segmentRangeForTrim(10, 100, 0, 50), { from: 0, to: 4 })
  assert.deepEqual(segmentRangeForTrim(4, 40, 30, 40), { from: 3, to: 3 })
})

test('undo stack push/pop', () => {
  let stack = pushTrimUndo([], { kind: 'apply', newId: 'a'.repeat(32), sourceId: 'b'.repeat(32) })
  stack = pushTrimUndo(stack, { kind: 'apply', newId: 'c'.repeat(32), sourceId: 'b'.repeat(32) })
  const once = popTrimUndo(stack)
  assert.equal(once.entry?.newId, 'c'.repeat(32))
  assert.equal(once.stack.length, 1)
  const empty = popTrimUndo([])
  assert.equal(empty.entry, null)
})

test('parity matrix: Windows tested; macOS/Linux deferred or unverified; no fake claims', () => {
  assert.ok(CAPTURE_PARITY_MATRIX.some((r) => r.platform === 'win32' && r.status === 'tested'))
  const mac = captureParityRows('darwin')
  assert.ok(mac.every((r) => r.status === 'deferred' || r.status === 'unverified'))
  assert.ok(mac.some((r) => r.api === 'screencapturekit' && r.status === 'deferred'))
  const linux = captureParityRows('linux')
  assert.ok(linux.some((r) => r.api === 'pipewire-portal' && r.status === 'deferred'))
  assert.equal(captureParityNotice('win32'), null)
  assert.match(captureParityNotice('darwin') ?? '', /unverified|deferred/)
  const reg = captureCapabilityRegister()
  assert.ok(reg.every((r) => r.id.startsWith('capture:')))
  assert.match(captureParityLabel(mac[0]!), /— (deferred|unverified)/)
})

test('applyQuickTrim: user-initiated new asset, source untouched, undo discards only the new id', async () => {
  const dir = await tmp()
  const store = new CaptureStore(dir, () => PLAIN)
  const c = new CaptureController(store)
  assert.equal((await c.start(src, true)).state, 'recording')
  for (let i = 0; i < 8; i++) await c.push(new Uint8Array(16).fill(i + 1))
  const j = await c.stop()
  assert.ok(j)
  const sourceId = j!.id
  const before = await store.scanOne(sourceId)
  assert.ok(before.segments.length >= 1)

  const refused = await applyQuickTrim(
    store,
    { sourceId, sourceDurationSec: 8, inSec: 0, outSec: 4, protected: false, sourceLabel: 'Null device' },
    { userInitiated: false }
  )
  assert.equal(refused.ok, false)

  const applied = await applyQuickTrim(
    store,
    { sourceId, sourceDurationSec: 8, inSec: 0, outSec: 4, protected: false, sourceLabel: 'Null device' },
    { userInitiated: true }
  )
  assert.equal(applied.ok, true)
  if (!applied.ok) return
  const afterSource = await store.scanOne(sourceId)
  assert.equal(afterSource.segments.length, before.segments.length)
  assert.deepEqual(afterSource.problems, before.problems)
  const neo = await store.scanOne(applied.journal.id)
  assert.equal(neo.journal?.state, 'stopped')
  assert.ok((neo.journal?.chunks ?? 0) >= 1)
  const trimMeta = await readFile(path.join(store.captureDir(applied.journal.id), 'trim.json'), 'utf8')
  assert.match(trimMeta, /quick-trim/)
  assert.match(trimMeta, new RegExp(sourceId))

  await undoQuickTrim(store, applied.journal.id)
  const ids = await readdir(dir)
  assert.ok(ids.includes(sourceId))
  assert.ok(!ids.includes(applied.journal.id))
})

test('applyQuickTrim: protected path seals chunks and refuses when locked', async () => {
  const key = randomBytes(32)
  let locked = false
  const prot = (): Protection =>
    locked
      ? { protected: true, domain: 'd'.repeat(32), key: () => null }
      : { protected: true, domain: 'd'.repeat(32), key: () => key }
  const dir = await tmp()
  const store = new CaptureStore(dir, prot)
  const c = new CaptureController(store)
  await c.start(src, true)
  await c.push(new Uint8Array(24).fill(9))
  await c.push(new Uint8Array(24).fill(8))
  const j = await c.stop()
  assert.ok(j?.protected)

  locked = true
  const refused = await applyQuickTrim(
    store,
    { sourceId: j!.id, sourceDurationSec: 2, inSec: 0, outSec: 2, protected: true, sourceLabel: 'P' },
    { userInitiated: true }
  )
  assert.equal(refused.ok, false)
  assert.match((refused as { notice: string }).notice, /locked/i)

  locked = false
  const ok = await applyQuickTrim(
    store,
    { sourceId: j!.id, sourceDurationSec: 2, inSec: 0, outSec: 2, protected: true, sourceLabel: 'P' },
    { userInitiated: true }
  )
  assert.equal(ok.ok, true)
  if (!ok.ok) return
  assert.equal(ok.journal.protected, true)
  const scan = await store.scanOne(ok.journal.id)
  assert.equal(scan.locked, false)
  assert.ok((scan.journal?.chunks ?? 0) >= 1)
})
