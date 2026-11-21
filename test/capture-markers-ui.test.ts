/**
 * CAP-markers-ui: panel helpers + startup purgeRings leaves recordings/markers.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureController } from '../src/main/captureController'
import {
  formatReplayBudget,
  formatReplayPreviewSummary,
  REPLAY_UI_PRESETS_SEC
} from '../src/renderer/src/components/CaptureRecordPanel'
import type { Protection } from '../src/main/recordingStore'
import type { CaptureSource } from '../src/shared/capture'

const src: CaptureSource = { id: 'null:1', kind: 'null', label: 'Null device', grant: 'granted' }
const tmp = () => mkdtemp(path.join(tmpdir(), 'mm-cap-ui-'))
const PLAIN: Protection = { protected: false }
const chunk = (n: number, len = 32) => new Uint8Array(len).fill(n)

function clock() {
  let t = 1_000_000
  return { now: () => t, tick: (ms: number) => { t += ms } }
}

test('UI helpers: budget and preview labels; presets stay inside clamp range', () => {
  assert.equal(formatReplayBudget({
    enabled: false, heldSeconds: 0, heldBytes: 0, maxBytes: 512 * 1024 * 1024, keepSeconds: 30, truncated: false
  }), 'Save last: off')
  assert.match(formatReplayBudget({
    enabled: true, heldSeconds: 12.4, heldBytes: 2_500_000, maxBytes: 512 * 1024 * 1024, keepSeconds: 30, truncated: false
  }), /Buffer 12s of 30s/)
  assert.match(formatReplayBudget({
    enabled: true, heldSeconds: 8, heldBytes: 1000, maxBytes: 10_000, keepSeconds: 60, truncated: true
  }), /disk limit/)
  assert.equal(formatReplayPreviewSummary({ seconds: 29.6, chunks: 1, bytes: 2048 }), '30 s · 1 chunk · 2 KB')
  assert.equal(formatReplayPreviewSummary({ seconds: 10, chunks: 3, bytes: 3_000_000 }), '10 s · 3 chunks · 3.0 MB')
  for (const s of REPLAY_UI_PRESETS_SEC) {
    assert.ok(s >= 5 && s <= 600, String(s))
  }
})

test('startup purgeRings: leftover ring folders removed; segments and markers kept', async () => {
  const k = clock()
  const store = new CaptureStore(await tmp(), () => PLAIN)
  const c = new CaptureController(store, true, k.now)
  await c.setReplay(10)
  await c.start(src, true)
  await c.push(chunk(1))
  k.tick(1000)
  await c.push(chunk(2))
  await c.addMarker({ name: 'Keep me' })
  const id = c.captureId!
  const root = path.dirname(store.captureDir(id))
  const otherId = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
  const leftover = path.join(root, otherId, 'ring')
  await mkdir(leftover, { recursive: true })
  await writeFile(path.join(leftover, 'seg0.mmring'), Buffer.from(chunk(9)))

  // Same call wired once at capture startup in src/main/index.ts.
  await store.purgeRings()
  assert.equal((await readdir(store.captureDir(id))).includes('ring'), false)
  assert.ok((await readdir(store.captureDir(id))).includes('s0.mmcap'))
  const markers = await store.loadMarkers(id)
  assert.equal(markers[0]?.name, 'Keep me')
  assert.equal((await readdir(path.join(root, otherId))).includes('ring'), false)
})
