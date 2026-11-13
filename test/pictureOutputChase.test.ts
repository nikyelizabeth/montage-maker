import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  chaseActive,
  chasedTransportSnapshot,
  pictureClockFromChased,
  pictureFrameFromChased
} from '../src/shared/pictureOutputChase'
import { pictureFps, pictureFrameIndex } from '../src/shared/pictureOutput'

test('chaseActive: locking/locked/freewheel only', () => {
  assert.equal(chaseActive('idle'), false)
  assert.equal(chaseActive('locking'), true)
  assert.equal(chaseActive('locked'), true)
  assert.equal(chaseActive('freewheel'), true)
})

test('leader / no chase: picture follows local audio-master transport', () => {
  const snap = chasedTransportSnapshot(
    { samplePosition: 96000, sampleRate: 48000, playing: true },
    null
  )
  assert.ok(snap)
  assert.equal(snap!.chasing, false)
  assert.equal(snap!.sample, 96000)
  const clock = pictureClockFromChased(snap!, pictureFps('24'), 0)
  assert.equal(clock.chasing, false)
  assert.equal(pictureFrameIndex(clock), pictureFrameFromChased(snap!, pictureFps('24'), 0))
})

test('chase jump updates frameIndex without a separate interpolator', () => {
  const fps = pictureFps('24')
  const sr = 48000
  // 24 fps @ 48 kHz → 2000 samples/frame.
  const before = chasedTransportSnapshot(
    { samplePosition: 0, sampleRate: sr, playing: true },
    { state: 'locked', targetSec: 1 }
  )
  assert.ok(before)
  assert.equal(before!.chasing, true)
  assert.equal(before!.sample, sr) // 1 s
  assert.equal(pictureFrameFromChased(before!, fps, 0), 24)

  // Locate jump: chase target leaps to 10 s — frameIndex follows targetSec*sr via pictureFrameIndex only.
  const after = chasedTransportSnapshot(
    { samplePosition: sr, sampleRate: sr, playing: true }, // transport may still be at old locate
    { state: 'locked', targetSec: 10 }
  )
  assert.ok(after)
  assert.equal(after!.sample, sr * 10)
  assert.equal(pictureFrameFromChased(after!, fps, 0), 240)
  // Same math as feeding the jumped sample into pictureFrameIndex directly (no video clock).
  assert.equal(
    pictureFrameFromChased(after!, fps, 0),
    pictureFrameIndex({ sample: after!.sample, sampleRate: sr, fps, offsetSamples: 0 })
  )
})

test('freewheel uses chase target; idle / source-off falls back to transport', () => {
  const sr = 48000
  const fw = chasedTransportSnapshot(
    { samplePosition: 1000, sampleRate: sr, playing: true },
    { state: 'freewheel', targetSec: 2.5 }
  )
  assert.ok(fw)
  assert.equal(fw!.chasing, true)
  assert.equal(fw!.sample, Math.round(2.5 * sr))

  const idle = chasedTransportSnapshot(
    { samplePosition: 12345, sampleRate: sr, playing: false },
    { state: 'idle', targetSec: 99 }
  )
  assert.ok(idle)
  assert.equal(idle!.chasing, false)
  assert.equal(idle!.sample, 12345)
})

test('locking keeps transport sample until the first locate target exists', () => {
  const snap = chasedTransportSnapshot(
    { samplePosition: 4000, sampleRate: 48000, playing: false },
    { state: 'locking', targetSec: 0 }
  )
  assert.ok(snap)
  assert.equal(snap!.chasing, true)
  assert.equal(snap!.sample, 4000)
})
