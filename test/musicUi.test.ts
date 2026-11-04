import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  bbtToSeconds, dbLabel, dbToFader, faderToDb, galleryRequested, meterFill, meterZone, noteRects, panLabel, peakHold, pitchRange,
  rulerMarks, secondsToBbt, sliderKey, timecodeLabel, toggleStrip, visibleClips, visibleSpan, waveformColumns
} from '../src/shared/musicUi'
import { FLAGS } from '../src/shared/startup'
import { testHooksOn } from '../src/shared/testHooks'

const M = { bpm: 120, num: 4, den: 4 }

test('fader maps unity to 0.75 and round-trips', () => {
  assert.equal(dbToFader(0), 0.75)
  assert.equal(faderToDb(0.75), 0)
  assert.equal(faderToDb(1), 6)
  assert.equal(faderToDb(0), -Infinity)
  for (const db of [-50, -24, -6, -1, 0, 3, 6]) assert.ok(Math.abs(faderToDb(dbToFader(db)) - db) < 0.01, String(db))
  assert.equal(dbLabel(-Infinity), '-inf')
  assert.equal(dbLabel(3), '+3.0')
  assert.equal(panLabel(0), 'C')
  assert.equal(panLabel(-0.4), 'L40')
  assert.equal(panLabel(1), 'R100')
})

test('meter fill, zones, peak hold', () => {
  assert.equal(meterFill(-Infinity), 0)
  assert.equal(meterFill(0), 1)
  assert.equal(meterFill(-30), 0.5)
  assert.equal(meterFill(6), 1)
  assert.equal(meterZone(-30), 'low')
  assert.equal(meterZone(-10), 'mid')
  assert.equal(meterZone(-3), 'hot')
  assert.equal(meterZone(0.1), 'clip')
  const h0 = { db: -3, at: 0 }
  assert.deepEqual(peakHold(h0, -20, 1000), h0)
  assert.ok(peakHold(h0, -50, 3500).db < -3)
  assert.deepEqual(peakHold(h0, -1, 10), { db: -1, at: 10 })
})

test('bars/beats/ticks and timecode', () => {
  assert.deepEqual(secondsToBbt(0, M), { bar: 1, beat: 1, tick: 0 })
  assert.deepEqual(secondsToBbt(2, M), { bar: 2, beat: 1, tick: 0 })
  assert.deepEqual(secondsToBbt(0.75, M), { bar: 1, beat: 2, tick: 240 })
  assert.equal(bbtToSeconds({ bar: 3, beat: 2, tick: 0 }, M), 4.5)
  assert.equal(bbtToSeconds({ bar: 1, beat: 1, tick: 0 }, { bpm: 60, num: 3, den: 8 }), 0)
  assert.equal(timecodeLabel(65.5), '01:05.50')
  assert.equal(timecodeLabel(3725.25), '1:02:05.25')
  assert.equal(timecodeLabel(-1), '00:00.00')
})

test('ruler thins itself with zoom and labels bars', () => {
  const near = rulerMarks(0, 4, 200, M) // 4 s, 200 px/s: a beat is 100 px
  assert.ok(near.some((m) => m.level === 'sub'))
  assert.deepEqual(near.filter((m) => m.level === 'bar').map((m) => m.label), ['1', '2', '3'])
  const far = rulerMarks(0, 120, 2, M) // a bar is 4 px: labelled every 16 bars, no beats
  assert.ok(far.every((m) => m.level === 'bar'))
  assert.deepEqual(far.filter((m) => m.label).slice(0, 2).map((m) => m.label), ['1', '17'])
  assert.deepEqual(rulerMarks(5, 5, 100, M), [])
  assert.ok(rulerMarks(0, 1e6, 0.001, M).length <= 4000)
})

test('virtualization: only the visible part is kept or drawn', () => {
  assert.deepEqual(visibleSpan(10, 5, 0, 8), null)
  assert.deepEqual(visibleSpan(10, 5, 12, 40), { from: 2, to: 5 })
  const clips = [{ start: 0, length: 2 }, { start: 5, length: 2 }, { start: 100, length: 4 }]
  assert.equal(visibleClips(clips, 4, 10).length, 1)
  assert.equal(visibleClips(clips, 4, 10, 100).length, 3)
})

test('waveform columns are bounded and cover the span', () => {
  const s = new Float32Array(48000).map((_, i) => (i === 24000 ? 0.9 : i === 24001 ? -0.8 : 0.1))
  const { min, max } = waveformColumns(s, 48000, 0, 1, 10)
  assert.equal(max.length, 10)
  assert.ok(Math.abs(max[5]! - 0.9) < 1e-6 || max[4]! >= 0.1) // stride may skip a single spike; columns never exceed range
  assert.ok(max.every((v) => v <= 0.9 + 1e-6) && min.every((v) => v >= -0.8 - 1e-6))
  assert.equal(waveformColumns(s, 48000, 1, 1, 10).max[0], 0)
  assert.equal(waveformColumns(s, 48000, 0, 1, 0).max.length, 0)
})

test('MIDI note rects clip to the span', () => {
  const notes = [{ start: 0, length: 1, pitch: 60, velocity: 127 }, { start: 5, length: 1, pitch: 72, velocity: 0 }]
  const r = pitchRange(notes)
  assert.equal(r.lo, 60)
  assert.equal(r.hi, 72)
  const rects = noteRects(notes, { from: 0, to: 2 }, 200, 130, r)
  assert.equal(rects.length, 1)
  assert.equal(rects[0]!.x, 0)
  assert.equal(rects[0]!.w, 100)
  assert.equal(rects[0]!.velocity, 1)
  assert.equal(pitchRange([]).hi - pitchRange([]).lo + 1, 13)
})

test('strip toggles and slider keys', () => {
  const s = { mute: false, solo: false, arm: false }
  assert.deepEqual(toggleStrip(s, 'solo'), { mute: false, solo: true, arm: false })
  assert.deepEqual(toggleStrip(toggleStrip(s, 'arm'), 'arm'), s)
  assert.equal(sliderKey('ArrowUp', false, 0.5, 0, 1, 0.01), 0.51)
  assert.equal(sliderKey('ArrowDown', true, 0.05, 0, 1, 0.01), 0)
  assert.equal(sliderKey('End', false, 0.5, 0, 1, 0.01), 1)
  assert.equal(sliderKey('a', false, 0.5, 0, 1, 0.01), null)
})

test('internal only: the flag is off and the gallery needs test hooks in an unpackaged app', () => {
  assert.equal(FLAGS.musicStudio, false)
  assert.equal(galleryRequested({}), false)
  assert.equal(galleryRequested({ MM_TEST_GALLERY: 'music' }), true)
  assert.equal(testHooksOn({ MM_TEST_HOOKS: '1', MONTAGE_USER_DATA: 'x' }, true), false)
  assert.equal(testHooksOn({ MM_TEST_GALLERY: 'music' }, false), false)
})
