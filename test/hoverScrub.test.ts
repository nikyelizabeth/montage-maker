import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canScrub, scrubBackgroundX, scrubFrame, scrubStep, snippetAllowed, snippetWindow } from '../src/shared/hoverScrub'
import { STRIP_FRAMES } from '../src/shared/timelineVisual'

test('pointer position picks a filmstrip frame, clamped to the strip', () => {
  assert.equal(scrubFrame(100, 100, 120), 0)
  assert.equal(scrubFrame(219, 100, 120), STRIP_FRAMES - 1)
  assert.equal(scrubFrame(160, 100, 120), Math.floor(STRIP_FRAMES / 2))
  assert.equal(scrubFrame(-50, 100, 120), 0)
  assert.equal(scrubFrame(900, 100, 120), STRIP_FRAMES - 1)
  assert.equal(scrubFrame(5, 0, 0), 0)
})

test('keyboard steps stay inside the strip', () => {
  assert.equal(scrubStep(0, -1), 0)
  assert.equal(scrubStep(STRIP_FRAMES - 1, 1), STRIP_FRAMES - 1)
  assert.equal(scrubStep(3, 1), 4)
})

test('background position spans the whole strip picture', () => {
  assert.equal(scrubBackgroundX(0), 0)
  assert.equal(scrubBackgroundX(STRIP_FRAMES - 1), 100)
  assert.equal(scrubBackgroundX(99), 100)
})

test('only plain videos of useful length scrub', () => {
  assert.equal(canScrub('video', 10), true)
  assert.equal(canScrub('video', 0.5), false)
  assert.equal(canScrub('video', undefined), false)
  assert.equal(canScrub('video', 10, true), false)
  assert.equal(canScrub('image', 10), false)
  assert.equal(canScrub('audio', 10), false)
})

test('audio snippet: from the middle, short files start at 0, never while the transport plays', () => {
  assert.deepEqual(snippetWindow(60), { start: 28, length: 4 })
  assert.deepEqual(snippetWindow(2), { start: 0, length: 2 })
  assert.deepEqual(snippetWindow(undefined), { start: 0, length: 4 })
  assert.equal(snippetAllowed('on', false), true)
  assert.equal(snippetAllowed('on', true), false)
  assert.equal(snippetAllowed('off', false), false)
  assert.equal(snippetAllowed(undefined, false), false)
})
