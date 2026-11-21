import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CAPTURE_4K60_BUDGET,
  CAPTURE_FALLBACK_1080P30,
  admitCaptureSession,
  captureBudgetRegister,
  type CaptureCaps
} from '../src/shared/captureBudget'

const caps = (over: Partial<CaptureCaps> = {}): CaptureCaps => ({
  ...CAPTURE_4K60_BUDGET,
  hwEncoderOk: true,
  ...over
})

test('CAPTURE_4K60_BUDGET is estimated, not measured', () => {
  assert.equal(CAPTURE_4K60_BUDGET.evidence, 'estimated')
  assert.match(CAPTURE_4K60_BUDGET.evidenceNote, /soak|synthetic|CI/i)
  assert.equal(CAPTURE_4K60_BUDGET.maxWidth, 3840)
  assert.equal(CAPTURE_4K60_BUDGET.maxFps, 60)
  const reg = captureBudgetRegister()
  assert.ok(reg.some((r) => r.id === 'capture.4k60.maxDiskMBps' && r.status === 'estimated'))
})

test('admitCaptureSession: admits in-budget 4K60 with hw encoder', () => {
  const r = admitCaptureSession({ width: 3840, height: 2160, fps: 60 }, caps())
  assert.equal(r.decision, 'admit')
  if (r.decision !== 'admit') return
  assert.equal(r.width, 3840)
  assert.equal(r.fps, 60)
  assert.equal(r.encoder, 'hw')
  assert.equal(r.notice, null)
})

test('admitCaptureSession: falls back honestly when over budget (no silent quality lie)', () => {
  // Caps admit 1080p30 software but refuse 4K60 (resolution ceiling).
  const tight = caps({
    maxWidth: 1920,
    maxHeight: 1080,
    maxFps: 30,
    maxDiskMBps: 8,
    maxCpuOneCorePercent: 50,
    hwEncoderOk: false
  })
  const r = admitCaptureSession({ width: 3840, height: 2160, fps: 60 }, tight)
  assert.equal(r.decision, 'fallback')
  if (r.decision !== 'fallback') return
  assert.equal(r.width, CAPTURE_FALLBACK_1080P30.width)
  assert.equal(r.height, CAPTURE_FALLBACK_1080P30.height)
  assert.equal(r.fps, CAPTURE_FALLBACK_1080P30.fps)
  assert.deepEqual(r.requested, { width: 3840, height: 2160, fps: 60 })
  assert.match(r.notice, /3840×2160@60/)
  assert.match(r.notice, /1920×1080@30/)
  assert.match(r.notice, /estimated/i)
})

test('admitCaptureSession: refuses when even fallback cannot fit', () => {
  const r = admitCaptureSession(
    { width: 3840, height: 2160, fps: 60 },
    caps({
      maxWidth: 640,
      maxHeight: 360,
      maxFps: 15,
      maxDiskMBps: 0.5,
      maxCpuOneCorePercent: 5,
      hwEncoderOk: false,
      freeDiskMiB: 100
    })
  )
  assert.equal(r.decision, 'refuse')
  if (r.decision !== 'refuse') return
  assert.match(r.notice, /budget|disk|space/i)
})

test('admitCaptureSession: software encoder when hw unavailable; prefers hw when ok', () => {
  const sw = admitCaptureSession({ width: 1280, height: 720, fps: 30 }, caps({ hwEncoderOk: false }))
  assert.equal(sw.decision, 'admit')
  if (sw.decision === 'admit') assert.equal(sw.encoder, 'sw')
  const hw = admitCaptureSession({ width: 1280, height: 720, fps: 30 }, caps({ hwEncoderOk: true }))
  assert.equal(hw.decision, 'admit')
  if (hw.decision === 'admit') assert.equal(hw.encoder, 'hw')
})
