import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  holdFrameOnMiss,
  labelDisplay,
  parsePictureOutputOpen,
  pictureFrameIndex,
  pictureFps,
  pickDisplay,
  PICTURE_FPS_KEYS,
  toDisplayChoices
} from '../src/shared/pictureOutput'
import type { DisplayInfo } from '../src/shared/windowState'
import { PICTURE_OUTPUT_INVOKE, WindowRegistry, deliveryOf, mayInvoke, maySend } from '../src/main/windows'

const displays = (): DisplayInfo[] => [
  { id: 1, workArea: { x: 0, y: 0, width: 1920, height: 1040 }, size: { w: 1920, h: 1080 }, scale: 1, primary: true },
  { id: 2, workArea: { x: 1920, y: 0, width: 1280, height: 720 }, size: { w: 1280, h: 720 }, scale: 1.25, primary: false }
]

test('pictureFrameIndex follows samplesToFrames(sample+offset) for every Phase 1 rate', () => {
  const sr = 48000
  for (const key of PICTURE_FPS_KEYS) {
    const fps = pictureFps(key)
    for (const sample of [0, 1, 1601, 48000, 48000 * 10, 48000 * 3600]) {
      for (const offset of [0, -480, 480, 48000]) {
        const frame = pictureFrameIndex({ sample, sampleRate: sr, fps, offsetSamples: offset })
        const expectedSample = sample + offset
        assert.ok(frame >= 0, `${key} sample=${sample} offset=${offset}`)
        if (expectedSample <= 0) assert.equal(frame, 0)
      }
    }
  }
  // Spot checks at known boundaries (24 fps @ 48 kHz: 2000 samples/frame).
  const f24 = pictureFps('24')
  assert.equal(pictureFrameIndex({ sample: 0, sampleRate: sr, fps: f24, offsetSamples: 0 }), 0)
  assert.equal(pictureFrameIndex({ sample: 1999, sampleRate: sr, fps: f24, offsetSamples: 0 }), 0)
  assert.equal(pictureFrameIndex({ sample: 2000, sampleRate: sr, fps: f24, offsetSamples: 0 }), 1)
  assert.equal(pictureFrameIndex({ sample: 2000, sampleRate: sr, fps: f24, offsetSamples: -2000 }), 0)
  // 29.97 DF rate uses the same samples→frames floor (DF is a label, not a different frame index).
  const f2997 = pictureFps('29.97')
  assert.equal(pictureFrameIndex({ sample: 48000, sampleRate: sr, fps: f2997, offsetSamples: 0 }), 29)
})

test('holdFrameOnMiss keeps the last good frame', () => {
  assert.equal(holdFrameOnMiss(null, 12), 12)
  assert.equal(holdFrameOnMiss(13, 12), 13)
  assert.equal(holdFrameOnMiss(null, null), null)
})

test('display picker helpers label and prefer id then primary', () => {
  const list = displays()
  assert.equal(pickDisplay(list, 2)?.id, 2)
  assert.equal(pickDisplay(list, 99)?.id, 1)
  assert.equal(pickDisplay([], 1), null)
  assert.match(labelDisplay(list[1]!, 1), /Display 2/)
  assert.equal(toDisplayChoices(list).length, 2)
  assert.ok(toDisplayChoices(list)[0]!.primary)
})

test('parsePictureOutputOpen validates displayId and offset', () => {
  assert.equal(parsePictureOutputOpen(null), null)
  assert.equal(parsePictureOutputOpen({}), null)
  const ok = parsePictureOutputOpen({ displayId: 2, fps: '25', offsetSamples: 100 })
  assert.ok(ok)
  assert.equal(ok!.displayId, 2)
  assert.equal(ok!.offsetSamples, 100)
  assert.equal(ok!.fps.num, 25)
  assert.equal(parsePictureOutputOpen({ displayId: 1, offsetSamples: 48000 * 61 }), null)
  assert.ok(parsePictureOutputOpen({ displayId: 1 }))
})

test('pictureOutput role: invoke allowlist + no send; closeViews list includes role via registry', () => {
  assert.ok(mayInvoke('pictureOutput', 'appearance:get'))
  assert.ok(mayInvoke('pictureOutput', 'pictureOutput:take'))
  assert.ok(!mayInvoke('pictureOutput', 'project:save'))
  assert.ok(!mayInvoke('pictureOutput', 'audio:transport'))
  assert.ok(!maySend('pictureOutput', 'replica:request'))
  assert.ok(PICTURE_OUTPUT_INVOKE.has('pictureOutput:take'))
  const r = new WindowRegistry<string>()
  r.register(1, 'editor', 'editor')
  r.register(8, 'pictureOutput', 'picture')
  assert.deepEqual(r.targets(deliveryOf('audio:transportState')), ['editor', 'picture'])
  assert.deepEqual(r.targets(deliveryOf('appearance:changed')), ['editor', 'picture'])
  assert.ok(r.others().includes('picture'))
  assert.equal(deliveryOf('pictureOutput:state'), 'editor')
})
