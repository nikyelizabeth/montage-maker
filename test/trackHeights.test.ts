import test from 'node:test'
import assert from 'node:assert/strict'
import { clampHeight, DEFAULT_HEIGHTS, heightOf, isCompact, laneAtHeights, MAX_TRACK_H, MIN_TRACK_H, nextPreset, parseHeights, pruneHeights, setAllPreset, setTrackHeight, setTrackPreset, zoomHeights } from '../src/shared/music/trackHeights'

test('presets and per-track override', () => {
  assert.equal(heightOf(DEFAULT_HEIGHTS, 'a'), 56)
  const all = setAllPreset(DEFAULT_HEIGHTS, 'expanded')
  assert.equal(heightOf(all, 'a'), 120)
  const one = setTrackPreset(all, 'b', 'compact')
  assert.equal(heightOf(one, 'b'), 32)
  assert.equal(heightOf(one, 'a'), 120)
  assert.deepEqual(setAllPreset(one, 'normal').per, {}, 'an all-tracks preset clears overrides')
  assert.equal(isCompact(32), true)
  assert.equal(isCompact(56), false)
})

test('drag sizes clamp; non-finite is normal', () => {
  assert.equal(clampHeight(1), MIN_TRACK_H)
  assert.equal(clampHeight(9999), MAX_TRACK_H)
  assert.equal(clampHeight(NaN), 56)
  assert.equal(heightOf(setTrackHeight(DEFAULT_HEIGHTS, 'a', 80.4), 'a'), 80)
})

test('vertical zoom scales every track and clamps', () => {
  const z = zoomHeights(setTrackHeight(DEFAULT_HEIGHTS, 'b', 100), ['a', 'b'], 2)
  assert.equal(heightOf(z, 'a'), 112)
  assert.equal(heightOf(z, 'b'), 200)
  assert.equal(heightOf(zoomHeights(z, ['a', 'b'], 100), 'a'), MAX_TRACK_H)
  assert.equal(heightOf(zoomHeights(DEFAULT_HEIGHTS, ['a'], 0.01), 'a'), MIN_TRACK_H)
})

test('nextPreset cycles and wraps', () => {
  assert.equal(nextPreset(32), 'normal')
  assert.equal(nextPreset(56), 'expanded')
  assert.equal(nextPreset(120), 'compact')
  assert.equal(nextPreset(77), 'expanded')
})

test('laneAtHeights follows variable heights', () => {
  const hs = [32, 56, 120]
  assert.equal(laneAtHeights(0, hs), 0)
  assert.equal(laneAtHeights(31, hs), 0)
  assert.equal(laneAtHeights(32, hs), 1)
  assert.equal(laneAtHeights(88, hs), 2)
  assert.equal(laneAtHeights(5000, hs), 2)
  assert.equal(laneAtHeights(-4, hs), 0)
  assert.equal(laneAtHeights(10, []), -1)
})

test('prune drops removed tracks; parse is defensive', () => {
  const h = setTrackHeight(setTrackHeight(DEFAULT_HEIGHTS, 'a', 80), 'gone', 90)
  assert.deepEqual(pruneHeights(h, ['a']).per, { a: 80 })
  assert.equal(pruneHeights(h, ['a', 'gone']), h)
  assert.deepEqual(parseHeights({ all: 'expanded', per: { a: 5000, b: 'x', c: 40 } }), { all: 'expanded', per: { a: MAX_TRACK_H, c: 40 } })
  assert.deepEqual(parseHeights('junk'), DEFAULT_HEIGHTS)
  assert.equal(parseHeights({ all: 'huge' }).all, 'normal')
})
