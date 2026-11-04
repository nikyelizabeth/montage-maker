import { test } from 'node:test'
import assert from 'node:assert/strict'
import { commandById } from '../src/shared/commands'
import { frameIndex, frameStep, frameTimecode, isVfr, stepInfo } from '../src/shared/player'

test('MP-3 frame step: one frame at the probed rate, snapped to boundaries', () => {
  assert.equal(frameStep(0, 1, 30, 10), 1 / 30)
  assert.equal(frameStep(1 / 30, -1, 30, 10), 0)
  assert.equal(frameStep(0, 1, 25, 10), 1 / 25)
  // Off the grid: first go to the next boundary in the direction of travel.
  assert.equal(frameStep(0.05, 1, 30, 10), 2 / 30)
  assert.equal(frameStep(0.05, -1, 30, 10), 1 / 30)
  // Unknown fps falls back to 30.
  assert.equal(frameStep(0, 1, null, 10), 1 / 30)
  assert.equal(frameStep(0, 1, NaN, 10), 1 / 30)
})

test('MP-3 frame step: bounds', () => {
  assert.equal(frameStep(0, -1, 30, 10), 0)
  // 10 s at 30 fps: last frame is index 299.
  assert.equal(frameStep(299 / 30, 1, 30, 10), 299 / 30)
  assert.equal(frameStep(9.99, 1, 30, 10), 299 / 30)
  // Unknown duration: no upper bound, never negative.
  assert.equal(frameStep(5, 1, 30, NaN), Math.round(5 * 30 + 1) / 30)
  assert.equal(frameStep(-3, 1, 30, 10), 1 / 30)
})

test('MP-3 frame step: 100 forward then 100 back returns to the start (no drift)', () => {
  for (const fps of [30, 29.97, 24, 23.976, 25, 60, 59.94]) {
    for (const start of [0, 1.5 / fps * 2, 3 / fps]) {
      const s = frameStep(start, 1, fps, 1000) // a boundary
      let t = s
      for (let i = 0; i < 100; i++) t = frameStep(t, 1, fps, 1000)
      assert.equal(frameIndex(t, fps), frameIndex(s, fps) + 100)
      for (let i = 0; i < 100; i++) t = frameStep(t, -1, fps, 1000)
      assert.equal(t, s, `fps ${fps}`)
    }
  }
  let t = 0
  for (let i = 0; i < 100; i++) t = frameStep(t, 1, 30, 100)
  for (let i = 0; i < 100; i++) t = frameStep(t, -1, 30, 100)
  assert.equal(t, 0)
})

test('MP-3 VFR flag, timecode and support', () => {
  assert.equal(isVfr(30, 30), false)
  assert.equal(isVfr(29.97, 30), false)
  assert.equal(isVfr(24.5, 30), true)
  assert.equal(isVfr(null, 30), false)
  assert.equal(frameTimecode(0, 30), '00:00:00:00')
  assert.equal(frameTimecode(1.4, 30), '00:00:01:12')
  assert.equal(frameTimecode(3725 + 5 / 25, 25), '01:02:05:05')
  assert.equal(frameIndex(10 / 30, 30), 10)
  assert.equal(stepInfo('video', 30, false).ok, true)
  assert.match(stepInfo('video', 30, true).tip, /Approximate/)
  assert.match(stepInfo('video', null, false).tip, /30 fps is assumed/)
  for (const k of ['audio', 'image', 'gif'] as const) {
    const s = stepInfo(k, 30, false)
    assert.equal(s.ok, false)
    assert.ok(s.tip.length > 20)
  }
})

test('MP-3 frame step keys unchanged', () => {
  assert.equal(commandById('player.stepBack')?.shortcut, ',')
  assert.equal(commandById('player.stepForward')?.shortcut, '.')
})
