import test from 'node:test'
import assert from 'node:assert/strict'
import { LABS_FLAGS } from '../src/shared/flags'
import { TempoMap } from '../src/shared/music/timebase'
import { snapSample, snapWithin, visibleSnapGrids, isSnapGrid } from '../src/shared/music/snap'
import {
  SNAP_TO_TRANSIENTS_LABS_ID,
  clearTransientCache,
  clipTransientTimelineSamples,
  detectTransientsFromAnalysis,
  detectTransientsFromPeaks,
  getActiveSnapTransients,
  getSourceTransients,
  nearestTransient,
  setActiveSnapTransients,
  storeSourceTransients,
  transientCacheKey
} from '../src/shared/music/transients'

const map = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)

test('labs.snapToTransients is listed and defaults off', () => {
  assert.equal(SNAP_TO_TRANSIENTS_LABS_ID, 'labs.snapToTransients')
  const flag = LABS_FLAGS.find((f) => f.id === SNAP_TO_TRANSIENTS_LABS_ID)
  assert.ok(flag)
  assert.equal(flag!.defaultEnabled, false)
  assert.equal(isSnapGrid('transients'), true)
  assert.deepEqual(visibleSnapGrids(false), ['bar', 'beat', '1/8', '1/16', 'off'])
  assert.ok(visibleSnapGrids(true).includes('transients'))
})

test('detectTransientsFromAnalysis uses real onsets only', () => {
  assert.deepEqual(detectTransientsFromAnalysis(null), [])
  assert.deepEqual(detectTransientsFromAnalysis({}), [])
  assert.deepEqual(detectTransientsFromAnalysis({ onsets: [48000, 24000, 48000, -1] }), [24000, 48000])
})

test('detectTransientsFromPeaks finds flux peaks on a silent-then-hit envelope', () => {
  const blockFrames = 512
  const blocks = 40
  const peaks = new Int16Array(blocks * 4)
  // Quiet then a sharp rise at block 20
  for (let b = 0; b < blocks; b++) {
    const v = b >= 20 ? 20000 : 100
    const i = b * 4
    peaks[i] = -v
    peaks[i + 1] = v
    peaks[i + 2] = -v
    peaks[i + 3] = v
  }
  const hits = detectTransientsFromPeaks(peaks, blockFrames, { minGapSamples: 512, sensitivity: 0.5 })
  assert.ok(hits.length >= 1)
  assert.equal(hits[0], 20 * blockFrames)
  assert.deepEqual(detectTransientsFromPeaks(new Int16Array(0), blockFrames), [])
})

test('shared cache + clip timeline mapping', () => {
  clearTransientCache()
  const key = transientCacheKey('src-a', 512)
  storeSourceTransients(key, [1000, 5000, 9000])
  assert.deepEqual(getSourceTransients(key), [1000, 5000, 9000])
  const timeline = clipTransientTimelineSamples({ start: 10000, sourceStart: 2000, length: 5000 }, [1000, 3000, 6000, 8000])
  // source window [2000, 7000): 3000 and 6000 → timeline 11000 and 14000
  assert.deepEqual(timeline, [11000, 14000])
})

test('snapSample/snapWithin honour active transients; empty list is free', () => {
  clearTransientCache()
  assert.equal(snapSample(1234, 'transients', map), 1234)
  setActiveSnapTransients([0, 48000, 96000])
  assert.deepEqual(getActiveSnapTransients(), [0, 48000, 96000])
  assert.equal(snapSample(40000, 'transients', map), 48000)
  assert.equal(snapSample(100, 'transients', map), 0)
  assert.equal(nearestTransient(50000, [0, 48000, 96000]), 48000)
  // Edge candidate still wins inside radius
  assert.equal(snapWithin(47000, 'transients', map, [47100], 500), 47100)
  // Explicit list overrides the active cache
  assert.equal(snapSample(100, 'transients', map, [200]), 200)
  // Other grids unchanged
  assert.equal(snapSample(30000, 'beat', map), 24000)
  clearTransientCache()
})
