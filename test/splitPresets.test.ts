import test from 'node:test'
import assert from 'node:assert/strict'
import { SPLIT_PRESETS, matchPreset, presetBottomHeight } from '../src/shared/splitPresets'

test('presets grow the timeline in order', () => {
  const h = SPLIT_PRESETS.map((p) => presetBottomHeight(p.id, 900, 90, 600))
  assert.deepEqual(h, [...h].sort((a, b) => a - b))
  assert.equal(h[1], 360)
})

test('heights stay within limits and leave the preview room', () => {
  assert.equal(presetBottomHeight('tall-timeline', 900, 90, 600), 600)
  assert.equal(presetBottomHeight('tall-timeline', 500, 90, 600), 340)
  assert.equal(presetBottomHeight('viewer-large', 200, 90, 600), 90)
})

test('matchPreset recognises a preset height and a dragged one', () => {
  assert.equal(matchPreset(362, 900, 90, 600), 'balanced')
  assert.equal(matchPreset(300, 900, 90, 600), null)
})
