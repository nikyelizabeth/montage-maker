import { test } from 'node:test'
import assert from 'node:assert/strict'
import { frameAt, framePos, frameSeconds, roundFrames } from '../src/shared/transport'

test('29.97 frame stepping has zero cumulative drift on the rational grid (2M frames, about 18.5 h)', () => {
  // The float rate 29.97 is ~1e-6 slow, so a float seek (k / 29.97) reaches frame k+1 at about k = 1e6.
  // Seeking to the rational start of each frame must map back to the same index across the whole span.
  const fps = 29.97
  for (let k = 0; k < 2000000; k++) {
    const t = frameSeconds(k, fps)
    if (frameAt(t, fps) !== k) assert.fail(`frame ${k} at ${t}s maps to ${frameAt(t, fps)}`)
  }
  // Mid-frame times still belong to their frame (sampled, not every frame, to keep the test fast).
  for (let k = 0; k < 2000000; k += 997) {
    assert.equal(frameAt(frameSeconds(k, fps) + frameSeconds(1, fps) / 2, fps), k, `mid-frame ${k}`)
  }
})

test('stepping one frame at a time lands on every frame index (29.97 and 30)', () => {
  for (const fps of [29.97, 30, 23.976, 59.94]) {
    let n = 0
    for (let i = 0; i < 100000; i++) {
      n = frameAt(frameSeconds(n, fps), fps) + 1
    }
    assert.equal(n, 100000, `fps ${fps}`)
  }
})

test('integer rates are unchanged and frame fraction is the progress into the frame', () => {
  assert.equal(frameAt(1, 30), 30)
  assert.equal(frameAt(1 - 1e-9, 30), 30)
  assert.equal(frameAt(1.0166, 30), 30)
  assert.equal(frameSeconds(30, 30), 1)
  assert.ok(Math.abs(framePos(0.5 / 30, 30) - 0.5) < 1e-12)
})

test('roundFrames rounds a time in seconds to the nearest frame count', () => {
  assert.equal(roundFrames(1, 30), 30)
  assert.equal(roundFrames(frameSeconds(1000, 29.97), 29.97), 1000)
  assert.equal(roundFrames(0, 29.97), 0)
})
