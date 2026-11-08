import { test } from 'node:test'
import assert from 'node:assert/strict'
import { equalSlicePoints, onsetSlicePoints, sanitizeSliceMarkers, sliceRanges, sliceAsOneShot, tempoFromAnalysis, MAX_SLICES } from '../src/shared/music/sampleSlices'
import type { AnalysisData } from '../src/shared/music/analysis'

const analysis = (extra: Partial<AnalysisData>): AnalysisData => ({ sampleRate: 48000, hopSize: 512, ...extra })

test('equal slices split the file into count parts with count-1 interior points', () => {
  assert.deepEqual(equalSlicePoints(1000, 4), [250, 500, 750])
  assert.deepEqual(sliceRanges(equalSlicePoints(1000, 4), 1000).map((r) => r.endSample - r.startSample), [250, 250, 250, 250])
  assert.deepEqual(equalSlicePoints(1000, 1), [500])
  assert.deepEqual(equalSlicePoints(1, 4), [])
  assert.deepEqual(equalSlicePoints(Number.NaN, 4), [])
  assert.equal(equalSlicePoints(100000, 1000).length, MAX_SLICES - 1)
})

test('onset slices use only real onsets inside the file; no analysis means no slices', () => {
  assert.deepEqual(onsetSlicePoints(null, 1000), [])
  assert.deepEqual(onsetSlicePoints(analysis({}), 1000), [])
  assert.deepEqual(onsetSlicePoints(analysis({ onsets: [900, 0, 120, 120, 1000, 1500, -4, 480.4] }), 1000), [120, 480, 900])
})

test('markers are sanitised: sorted, unique, inside bounds, malformed dropped', () => {
  assert.deepEqual(sanitizeSliceMarkers([300, 'x', null, 100, 100, 0, 1000, Number.NaN, 2000, 200.6], 1000), [100, 201, 300])
  assert.deepEqual(sanitizeSliceMarkers('nope', 1000), [])
})

test('ranges cover the whole file with no gaps or zero-length slices', () => {
  assert.deepEqual(sliceRanges([0, 400, 400, 1000, 700], 1000), [
    { startSample: 0, endSample: 400 },
    { startSample: 400, endSample: 700 },
    { startSample: 700, endSample: 1000 },
  ])
  assert.deepEqual(sliceRanges([], 500), [{ startSample: 0, endSample: 500 }])
  assert.deepEqual(sliceRanges([], 0), [])
})

test('a slice becomes a one-shot that never loops', () => {
  assert.deepEqual(sliceAsOneShot({ startSample: 10, endSample: 20 }), { startSample: 10, endSample: 20, playMode: 'oneShot', loop: false })
})

test('tempo comes only from a real analyser value in range', () => {
  assert.equal(tempoFromAnalysis(analysis({ tempoBpm: 120 })), 120)
  assert.equal(tempoFromAnalysis(analysis({ tempoBpm: null })), null)
  assert.equal(tempoFromAnalysis(analysis({})), null)
  assert.equal(tempoFromAnalysis(analysis({ tempoBpm: 900 })), null)
  assert.equal(tempoFromAnalysis(analysis({ tempoBpm: Number.NaN })), null)
  assert.equal(tempoFromAnalysis(null), null)
})
