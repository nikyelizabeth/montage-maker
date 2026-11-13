import test from 'node:test'
import assert from 'node:assert/strict'
import { LABS_FLAGS } from '../src/shared/flags'
import { TempoMap, TICKS_PER_QUARTER } from '../src/shared/music/timebase'
import {
  BEAT_MAPPING_LABS_ID,
  buildTempoMapFromMarkers,
  markerAlignmentErrors,
  moveBeatMarker,
  removeBeatMarker,
  suggestMarkersFromAnalysis,
  upsertBeatMarker,
  type BeatMarker
} from '../src/shared/music/beatMap'

const SR = 48000
const SIG = { num: 4, den: 4 } as const

/** Samples for N bars at constant bpm (4/4). */
function samplesForBars(bars: number, bpm: number): number {
  const quarters = bars * 4
  return Math.round((quarters * 60 * SR) / bpm)
}

test('labs.beatMapping is listed and defaults off', () => {
  assert.equal(BEAT_MAPPING_LABS_ID, 'labs.beatMapping')
  const flag = LABS_FLAGS.find((f) => f.id === BEAT_MAPPING_LABS_ID)
  assert.ok(flag)
  assert.equal(flag!.defaultEnabled, false)
  assert.equal(flag!.risk, 'low')
})

test('constant 120 bpm: two markers four bars apart rebuild 120', () => {
  const s4 = samplesForBars(4, 120)
  const markers: BeatMarker[] = [
    { id: 'a', sample: 0, bar: 1 },
    { id: 'b', sample: s4, bar: 5 }
  ]
  const r = buildTempoMapFromMarkers(markers, SR, SIG)
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.equal(r.tempo.length, 1)
  assert.equal(r.tempo[0]!.tick, 0)
  assert.ok(Math.abs(r.tempo[0]!.bpm - 120) < 1e-6)
  const map = new TempoMap({ tempo: r.tempo, sig: [{ bar: 1, num: 4, den: 4 }] }, SR)
  assert.equal(map.bbtToSamples({ bar: 5, beat: 1, tick: 0, subTick: 0 }), s4)
})

test('two tempos: slow then fast keeps each marker on its bar', () => {
  const s4at90 = samplesForBars(4, 90)
  const s4at140 = samplesForBars(4, 140)
  const markers: BeatMarker[] = [
    { id: 'a', sample: 0, bar: 1 },
    { id: 'b', sample: s4at90, bar: 5 },
    { id: 'c', sample: s4at90 + s4at140, bar: 9 }
  ]
  const r = buildTempoMapFromMarkers(markers, SR, SIG)
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.equal(r.tempo.length, 2)
  // Integer sample rounding means recovered bpm is within ~0.01 of the nominal.
  assert.ok(Math.abs(r.tempo[0]!.bpm - 90) < 0.02, `got ${r.tempo[0]!.bpm}`)
  assert.equal(r.tempo[1]!.tick, 4 * 4 * TICKS_PER_QUARTER)
  assert.ok(Math.abs(r.tempo[1]!.bpm - 140) < 0.02, `got ${r.tempo[1]!.bpm}`)
  const errs = markerAlignmentErrors(markers, r.tempo, SR, SIG)
  for (const e of errs) assert.ok(Math.abs(e.delta) <= 1, `${e.id} delta ${e.delta}`)
})

test('leading segment when first marker is bar 3 (bar 1 stays at sample 0)', () => {
  const s2 = samplesForBars(2, 100)
  const s2b = samplesForBars(2, 100)
  const markers: BeatMarker[] = [
    { id: 'm3', sample: s2, bar: 3 },
    { id: 'm5', sample: s2 + s2b, bar: 5 }
  ]
  const r = buildTempoMapFromMarkers(markers, SR, SIG)
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.equal(r.tempo[0]!.tick, 0)
  assert.ok(Math.abs(r.tempo[0]!.bpm - 100) < 1e-6)
  const map = new TempoMap({ tempo: r.tempo, sig: [{ bar: 1, num: 4, den: 4 }] }, SR)
  assert.equal(map.bbtToSamples({ bar: 3, beat: 1, tick: 0, subTick: 0 }), s2)
})

test('refuses bar 1 away from sample 0 and unsorted / short lists', () => {
  assert.equal(buildTempoMapFromMarkers([{ id: 'a', sample: 100, bar: 1 }, { id: 'b', sample: 200, bar: 2 }], SR).ok, false)
  assert.equal(buildTempoMapFromMarkers([{ id: 'a', sample: 0, bar: 1 }], SR).ok, false)
  assert.equal(
    buildTempoMapFromMarkers(
      [
        { id: 'a', sample: 0, bar: 1 },
        { id: 'b', sample: 1000, bar: 1 }
      ],
      SR
    ).ok,
    false
  )
})

test('suggestMarkersFromAnalysis prefers beats and seeds bar 1 at 0', () => {
  const bar = samplesForBars(1, 120)
  const q = bar / 4
  // 4/4 downbeats every 4 beats: samples 0, bar, 2*bar
  const beats = [0, q, 2 * q, 3 * q, bar, bar + q, bar + 2 * q, bar + 3 * q, 2 * bar]
  const markers = suggestMarkersFromAnalysis({ beats }, { beatsPerBar: 4, barsPerMarker: 1 })
  assert.ok(markers.length >= 3)
  assert.equal(markers[0]!.sample, 0)
  assert.equal(markers[0]!.bar, 1)
  assert.equal(markers[1]!.bar, 2)
  assert.equal(markers[1]!.sample, bar)
  assert.equal(suggestMarkersFromAnalysis({ onsets: [] }).length, 0)
  assert.equal(suggestMarkersFromAnalysis(null).length, 0)
})

test('upsert / remove / move are pure marker edits', () => {
  let m: BeatMarker[] = [
    { id: 'a', sample: 0, bar: 1 },
    { id: 'b', sample: 1000, bar: 2 }
  ]
  m = upsertBeatMarker(m, { id: 'c', sample: 2000, bar: 3 })
  assert.equal(m.length, 3)
  m = moveBeatMarker(m, 'b', 1500)
  assert.equal(m.find((x) => x.id === 'b')!.sample, 1500)
  m = removeBeatMarker(m, 'c')
  assert.equal(m.length, 2)
  assert.deepEqual(
    removeBeatMarker(m, 'missing'),
    m
  )
})
