import { test } from 'node:test'
import assert from 'node:assert/strict'
import { kindTrackVar, MIN_TICK_PX, TICK_STEPS, tickLabel, tickStepFor } from '../src/shared/timelineVisuals'

test('tickStepFor picks the smallest step with enough pixels between ticks', () => {
  assert.equal(tickStepFor(100), 1) // 1 s * 100 px >= 70
  assert.equal(tickStepFor(700), 0.1)
  assert.equal(tickStepFor(10), 10)
  assert.equal(tickStepFor(0.0001), TICK_STEPS[TICK_STEPS.length - 1])
  for (const pps of [0.5, 3, 20, 140, 900]) assert.ok(tickStepFor(pps) * pps >= MIN_TICK_PX || tickStepFor(pps) === 7200)
})

test('kindTrackVar maps clip kinds onto the shared track palette', () => {
  assert.equal(kindTrackVar('video'), '--track-5')
  assert.equal(kindTrackVar('image'), '--track-2')
  assert.equal(kindTrackVar('gif'), '--track-3')
  assert.equal(kindTrackVar('other'), '--video')
})

test('tickLabel shows tenths only below one second steps', () => {
  assert.equal(tickLabel(65.5, 0.5), '1:05.5')
  assert.equal(tickLabel(0, 0.1), '0:00.0')
  assert.equal(tickLabel(65, 1), tickLabel(65, 5))
})
