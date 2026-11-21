import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureController } from '../src/main/captureController'
import { gamePlatformStatus, gameSourceFromProbe, stubGameProbes, UNSUPPORTED_GAME_NOTICE } from '../src/shared/captureGame'

const [wgc, dup, exclusive] = stubGameProbes()

test('prefers Windows Graphics Capture, falls back to duplication, refuses honestly', () => {
  const a = gameSourceFromProbe(wgc)
  assert.ok(a.ok && a.api === 'wgc' && a.source.kind === 'game')
  const b = gameSourceFromProbe(dup)
  assert.ok(b.ok && b.api === 'dxgi-duplication')
  const c = gameSourceFromProbe(exclusive)
  assert.deepEqual(c, { ok: false, notice: UNSUPPORTED_GAME_NOTICE })
  assert.equal(gameSourceFromProbe({ ...dup, duplicationAvailable: false }).ok, false)
})

test('other platforms are labelled unverified and produce no source', () => {
  assert.equal(gamePlatformStatus('win32'), 'tested')
  assert.equal(gamePlatformStatus('darwin'), 'unverified')
  const r = gameSourceFromProbe(wgc, 'linux')
  assert.ok(!r.ok && /unverified/.test(r.notice))
})

test('stub game source records through the controller: user start, revoke pauses, stop keeps data', async () => {
  const store = new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-capgame-')), () => ({ protected: false }))
  const c = new CaptureController(store)
  const r = gameSourceFromProbe(wgc)
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal((await c.start(r.source, false)).state, 'idle')
  assert.equal((await c.start(r.source, true)).state, 'recording')
  assert.equal(c.indicator.visible, true)
  await c.push(new Uint8Array(16).fill(1))
  const paused = await c.setGrant('revoked')
  assert.equal(paused.state, 'paused')
  assert.match(paused.notice ?? '', /took back permission/)
  await c.push(new Uint8Array(16).fill(2)) // dropped while paused
  const j = await c.stop()
  assert.equal(j?.chunks, 1)
  assert.deepEqual((await store.scanOne(j!.id)).problems, [])
})
