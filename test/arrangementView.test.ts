import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TempoMap } from '../src/shared/music/timebase'
import { snapSample, snapWithin } from '../src/shared/music/snap'
import { clampPps, clipInRange, dragClip, dragModeAt, laneAt, pxToSample, rulerMarks, sampleToPx, selectClip, visibleRange, zoomAround } from '../src/shared/music/arrangementView'

import { automationValueText, curvesForTrack, laneLine, valueToY, yToValue, VOLUME_LANE_RANGE } from '../src/shared/music/automationLane'
import type { AutomationCurve } from '../src/shared/music/automation'

test('automation lane: point tooltip values carry their unit', () => {
  assert.equal(automationValueText('volume', -12), '-12.0 dB')
  assert.equal(automationValueText('pan', 1), 'R 100%')
  assert.equal(automationValueText('pan', -0.5), 'L 50%')
  assert.equal(automationValueText('pan', 0), 'C')
})

test('automation lane: volume uses a tighter display range so mid-level shapes span more than 8 px', () => {
  assert.equal(VOLUME_LANE_RANGE.min, -30)
  assert.equal(VOLUME_LANE_RANGE.max, 6)
  const y0 = valueToY('volume', 0, 40)
  const y12 = valueToY('volume', -12, 40)
  const y18 = valueToY('volume', -18, 40)
  assert.ok(Math.abs(y12 - y0) > 8, `0 to −12 dB span ${Math.abs(y12 - y0)} px`)
  assert.ok(Math.abs(y18 - y0) > 8, `0 to −18 dB span ${Math.abs(y18 - y0)} px`)
  for (const v of [-30, -18, -12, -6, 0, 6]) {
    assert.ok(Math.abs(yToValue('volume', valueToY('volume', v, 40), 40) - v) < 1e-9, `round-trip ${v}`)
  }
})

test('automation lane: curves per track, y from range, line spans the lane and follows points', () => {
  const lin = { k: 'linear' } as const
  const c: AutomationCurve = { id: 'a1', prop: 'pan', target: 't1', anchor: 'absolute', points: [{ pos: 48000, v: -1, e: lin }, { pos: 96000, v: 1, e: lin }] }
  assert.equal(curvesForTrack([c], 't1').length, 1)
  assert.equal(curvesForTrack([c], 't2').length, 0)
  assert.equal(curvesForTrack(undefined, 't1').length, 0)
  // Inset by half a diamond (7 px) so points at the value limits show whole (FIX-UX-shared-curve-editor-b-review cp1).
  assert.equal(valueToY('pan', 1, 40), 7)
  assert.equal(valueToY('pan', -1, 40), 33)
  assert.equal(valueToY('pan', 1, 16), 4) // short lane: inset shrinks to a quarter of the height
  const line = laneLine(c, 48000, 40, 400, 40)
  assert.equal(line[0].x, 0)
  assert.equal(line[0].y, 33) // holds the first value before the first point
  assert.equal(line[line.length - 1].x, 400)
  assert.equal(line[line.length - 1].y, 7)
  assert.ok(line.some((q) => q.x === 40 && q.y === 33) && line.some((q) => q.x === 80 && q.y === 7))
  const musical: AutomationCurve = { ...c, anchor: 'musical', points: [{ pos: 0, v: 0, e: lin }] }
  assert.deepEqual(laneLine(musical, 48000, 40, 400, 40), []) // no tempo map: nothing drawn rather than wrong
})

// 120 bpm, 4/4, 48 kHz: beat = 24000 samples, bar = 96000.
const map = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)
const map68 = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 6, den: 8 }] }, 48000)

test('snap: bar, beat, 1/8, 1/16, off', () => {
  assert.equal(snapSample(50000, 'bar', map), 96000)
  assert.equal(snapSample(40000, 'bar', map), 0)
  assert.equal(snapSample(30000, 'beat', map), 24000)
  assert.equal(snapSample(37000, 'beat', map), 48000)
  assert.equal(snapSample(13000, '1/8', map), 12000)
  assert.equal(snapSample(7000, '1/16', map), 6000)
  assert.equal(snapSample(12345, 'off', map), 12345)
  assert.equal(snapSample(-5, 'off', map), 0)
})

test('snap: beat follows the signature denominator', () => {
  // 6/8: the beat is an eighth = 12000 samples at 120 bpm
  assert.equal(snapSample(13000, 'beat', map68), 12000)
})

test('snapWithin: edges win inside the radius, the grid otherwise', () => {
  assert.equal(snapWithin(50100, 'bar', map, [50000], 500), 50000)
  assert.equal(snapWithin(50100, 'bar', map, [60000], 500), 96000)
  assert.equal(snapWithin(1234, 'off', map, [1300], 100), 1300)
})

test('zoom and pixel maths', () => {
  assert.equal(sampleToPx(48000, 48000, 40), 40)
  assert.equal(pxToSample(40, 48000, 40), 48000)
  assert.equal(clampPps(1e9), 2000)
  assert.equal(clampPps(0), 2)
  const z = zoomAround(40, 100, 50, 2)
  assert.equal(z.pps, 80)
  // the sample under the anchor stays under it
  assert.equal(pxToSample(100 + 50, 48000, 40), pxToSample(z.scrollPx + 50, 48000, z.pps))
  assert.deepEqual(visibleRange(0, 400, 48000, 40), { start: 0, end: 480000 })
})

test('virtualisation keeps only clips in range', () => {
  const r = { start: 1000, end: 2000 }
  assert.equal(clipInRange(0, 500, r), false)
  assert.equal(clipInRange(500, 600, r), true)
  assert.equal(clipInRange(2000, 10, r), false)
  assert.equal(clipInRange(2000, 10, r, 50), true)
  assert.equal(clipInRange(1500, 0, r), false)
})

test('ruler marks: bars with beats, and seconds', () => {
  const bars = rulerMarks('bars', { start: 0, end: 96000 * 3 }, map, 200)
  assert.deepEqual(bars.filter((m) => m.major).map((m) => m.label), ['1', '2', '3', '4'])
  assert.ok(bars.some((m) => !m.major), 'beat ticks when zoomed in')
  const wide = rulerMarks('bars', { start: 0, end: 96000 * 40 }, map, 10)
  assert.ok(wide.length < 40, 'labels thinned out when zoomed out')
  const secs = rulerMarks('seconds', { start: 0, end: 48000 * 10 }, map, 40)
  assert.equal(secs[0].sample, 0)
  assert.ok(secs.length >= 3)
})

test('drag: move snaps and never goes negative', () => {
  const c = { start: 96000, length: 48000, sourceStart: 0 }
  assert.deepEqual(dragClip('move', c, 30000, { grid: 'beat', map }), { ...c, start: 120000 })
  assert.equal(dragClip('move', c, -500000, { grid: 'off', map }).start, 0)
})

test('drag: trim keeps the audio in place and respects source bounds', () => {
  const c = { start: 96000, length: 96000, sourceStart: 24000 }
  const a = dragClip('trimStart', c, 24000, { grid: 'beat', map })
  assert.deepEqual(a, { start: 120000, length: 72000, sourceStart: 48000 })
  // cannot reveal audio before the file's start
  const b = dragClip('trimStart', c, -90000, { grid: 'off', map })
  assert.equal(b.sourceStart, 0)
  assert.equal(b.start, 72000)
  // cannot go past the file's end
  const e = dragClip('trimEnd', c, 500000, { grid: 'off', map, sourceSamples: 100000 })
  assert.equal(e.length, 76000)
  // cannot invert
  const t = dragClip('trimEnd', c, -500000, { grid: 'off', map })
  assert.ok(t.length >= 1)
})

test('drag mode, lanes and selection', () => {
  assert.equal(dragModeAt(2, 100), 'trimStart')
  assert.equal(dragModeAt(98, 100), 'trimEnd')
  assert.equal(dragModeAt(50, 100), 'move')
  assert.equal(dragModeAt(2, 10), 'move')
  assert.equal(laneAt(130, 60, 3), 2)
  assert.equal(laneAt(-5, 60, 3), 0)
  assert.equal(laneAt(10, 60, 0), -1)
  assert.deepEqual(selectClip(['a'], 'b', false), ['b'])
  assert.deepEqual(selectClip(['a'], 'b', true), ['a', 'b'])
  assert.deepEqual(selectClip(['a', 'b'], 'b', true), ['a'])
})
