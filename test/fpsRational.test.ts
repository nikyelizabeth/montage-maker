import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fpsToRational, framesToSamples, samplesToFrames } from '../src/shared/music/timebase'
import { normalizeProject, normalizeRender } from '../src/shared/montage/migrate'

test('legacy float fps maps to exact rationals', () => {
  assert.deepEqual(fpsToRational(23.976), { num: 24000, den: 1001 })
  assert.deepEqual(fpsToRational(29.97), { num: 30000, den: 1001 })
  assert.deepEqual(fpsToRational(59.94), { num: 60000, den: 1001 })
  assert.deepEqual(fpsToRational(30000 / 1001), { num: 30000, den: 1001 })
  assert.deepEqual(fpsToRational(24), { num: 24, den: 1 })
  assert.deepEqual(fpsToRational(30), { num: 30, den: 1 })
  assert.deepEqual(fpsToRational(12.5), { num: 25, den: 2 })
  for (const bad of [0, -1, NaN, Infinity, 5000]) assert.equal(fpsToRational(bad), null)
})

test('long-duration frame/sample roundtrip is exact at NTSC rates', () => {
  for (const fps of [{ num: 24000, den: 1001 }, { num: 30000, den: 1001 }, { num: 60000, den: 1001 }]) {
    for (const frame of [0, 1, 1001, 107892, 5_000_000]) {
      assert.equal(samplesToFrames(framesToSamples(frame, 48000, fps), 48000, fps), frame)
    }
  }
})

test('normalizeRender adds a rational that tracks fps and keeps fps untouched', () => {
  const r = normalizeRender({ fps: 29.97 })
  assert.equal(r.fps, 29.97)
  assert.deepEqual(r.fpsRational, { num: 30000, den: 1001 })
  // A stale stored rational is replaced, never trusted.
  const stale = normalizeRender({ fps: 24, fpsRational: { num: 30000, den: 1001 } })
  assert.deepEqual(stale.fpsRational, { num: 24, den: 1 })
  assert.equal(normalizeRender({ fps: 0 }).fpsRational, undefined)
})

test('normalizeProject keeps unknown fields and the legacy fps', () => {
  const p = normalizeProject({ version: 4, render: { fps: 59.94 } as never, media: [], audio: [] })
  assert.equal(p.render.fps, 59.94)
  assert.deepEqual(p.render.fpsRational, { num: 60000, den: 1001 })
})
