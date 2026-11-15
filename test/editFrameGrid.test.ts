import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FPS } from '../src/shared/music/timebase'
import { setClipDuration, splitClip, trimClipStart } from '../src/shared/montage/edit'
import type { Arrangement, ClipInstance } from '../src/shared/montage/model'

// Frame grid at the NTSC rate stored as a float (29.97): every edit must land on whole frames k * 1001 / 30000.
const FPS_FLOAT = 29.97
const { num, den } = FPS['29.97']
const frames = (sec: number): number => Math.round((sec * num) / den)
const clip = (duration: number): ClipInstance =>
  ({ id: 'c', sourceId: 's', start: 0, duration, hold: 0, filter: 'none' }) as unknown as ClipInstance

test('repeated trims and extends at 29.97 keep whole frames with zero drift', () => {
  const c = clip(10 * den / num)
  for (let i = 0; i < 1000; i++) setClipDuration(c, c.duration + 1.3 / FPS_FLOAT, FPS_FLOAT)
  const n = frames(c.duration)
  assert.equal(c.duration, (n * den) / num)
  assert.ok(Math.abs(c.duration - (n * den) / num) < 1e-12)
  // 10 + 1000 frames of stretching, each step rounded to the nearest frame (1.3 frames -> 1 frame).
  assert.equal(n, 10 + 1000)
  for (let i = 0; i < 400; i++) trimClipStart(c, 1 / FPS_FLOAT, FPS_FLOAT, undefined)
  assert.equal(frames(c.duration), 610)
  assert.ok(Math.abs(c.duration - (610 * den) / num) < 1e-12)
})

test('a split at 29.97 leaves two halves that add up to the original whole frames', () => {
  const a = { scenes: [{ id: 'sc', panels: [{ id: 'p', mirrorOf: null, offset: 0, clips: [clip(100 * den / num)] }] }] } as unknown as Arrangement
  const second = splitClip(a, { scene: 'sc', panel: 'p', clip: 'c' }, 37.4 * den / num, FPS_FLOAT, undefined)
  assert.ok(second)
  const clips = a.scenes[0]!.panels[0]!.clips
  assert.equal(clips.length, 2)
  assert.equal(frames(clips[0]!.duration), 37)
  assert.equal(frames(clips[1]!.duration), 63)
  assert.ok(Math.abs(clips[0]!.duration + clips[1]!.duration - (100 * den) / num) < 1e-12)
})
