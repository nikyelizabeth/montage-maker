import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createVirtualCameraController,
  NullVirtualCameraSink,
  VirtualCameraSinkError,
  virtualCameraCapability
} from '../src/shared/live/virtualCamera'
import {
  activatePrivacyCurtain,
  idlePrivacyCurtain,
  isPrivacySafeSlate
} from '../src/shared/live/privacyCurtain'
import type { LivePictureFrame } from '../src/shared/live/compositor'

const live = (): LivePictureFrame => ({
  sourceId: 'cam',
  width: 2,
  height: 2,
  rgba: new Uint8ClampedArray(16).fill(200)
})
const idle = idlePrivacyCurtain()
const up = activatePrivacyCurtain(idle, { nowMs: 0, currentSceneId: 's1', safeSceneId: 'safe', reason: 'hotkey' })
const o = { nowMs: 10, width: 4, height: 4 }

test('capability: no adapter is honestly unavailable on every platform', () => {
  for (const p of ['win32', 'darwin', 'linux']) {
    const c = virtualCameraCapability(p, null)
    assert.equal(c.availability, 'unavailable')
    assert.equal(c.needsOwnerDecision, true)
    assert.ok(c.reason.length > 10)
  }
})

test('unavailable: start never claims output and sends nothing', () => {
  const c = createVirtualCameraController({ platform: 'win32' })
  const s = c.start({ width: 4, height: 4 })
  assert.equal(s.state, 'off')
  assert.equal(s.outputActive, false)
  assert.equal(s.availability, 'unavailable')
  assert.equal(c.push(idle, [live()], o).framesSent, 0)
})

test('lifecycle: explicit start, frames flow, stop closes and revokes', () => {
  const sink = new NullVirtualCameraSink()
  const c = createVirtualCameraController({ platform: 'win32', sink })
  assert.equal(c.status().state, 'off')
  assert.equal(sink.opened, false) // never auto-starts
  assert.equal(c.start({ width: 4, height: 4 }).outputActive, true)
  assert.equal(c.push(idle, [live()], o).framesSent, 1)
  assert.equal(sink.frames[0].sourceId, 'cam')
  const s = c.stop('user')
  assert.equal(s.outputActive, false)
  assert.equal(sink.closeCount, 1)
  c.push(idle, [live()], o)
  assert.equal(sink.frames.length, 1, 'no frame after stop')
  c.stop('user')
  assert.equal(sink.closeCount, 1, 'stop is idempotent')
})

test('privacy curtain: only the safe slate reaches the sink, no leak', () => {
  const sink = new NullVirtualCameraSink()
  const c = createVirtualCameraController({ platform: 'win32', sink })
  c.start({ width: 4, height: 4 })
  const s = c.push(up, [live(), live()], o)
  assert.equal(sink.frames.length, 1)
  assert.ok(isPrivacySafeSlate(sink.frames[0].rgba))
  assert.ok(sink.frames.every((f) => f.sourceId !== 'cam'))
  assert.equal(s.framesHidden, 2)
})

test('Stop and lock revoke output; later frames never reach the sink', () => {
  for (const reason of ['stop', 'lock'] as const) {
    const sink = new NullVirtualCameraSink()
    const c = createVirtualCameraController({ platform: 'win32', sink })
    c.start({ width: 4, height: 4 })
    const s = c.stop(reason)
    assert.equal(s.outputActive, false)
    assert.equal(sink.opened, false)
    c.push(idle, [live()], o)
    assert.equal(sink.frames.length, 0)
    assert.equal(c.status().framesHidden, 1)
  }
})

test('permission denial on open: off/error state, sink closed, no output', () => {
  const sink = new NullVirtualCameraSink()
  sink.failOpenWith = new VirtualCameraSinkError('permission-denied', 'no')
  const c = createVirtualCameraController({ platform: 'darwin', sink })
  const s = c.start({ width: 4, height: 4 })
  assert.equal(s.state, 'error')
  assert.equal(s.availability, 'permission-denied')
  assert.equal(s.outputActive, false)
  assert.equal(c.push(idle, [live()], o).framesSent, 0)
})

test('device loss mid-stream: output revoked, queue cleared, no further writes', () => {
  const sink = new NullVirtualCameraSink()
  const c = createVirtualCameraController({ platform: 'win32', sink })
  c.start({ width: 4, height: 4 })
  c.push(idle, [live()], o)
  sink.failWriteWith = new VirtualCameraSinkError('device-lost', 'gone')
  const s = c.push(idle, [live()], o)
  assert.equal(s.state, 'error')
  assert.equal(s.availability, 'device-lost')
  assert.equal(s.outputActive, false)
  assert.equal(sink.opened, false)
  sink.failWriteWith = null
  c.push(idle, [live()], o)
  assert.equal(sink.frames.length, 1)
})
