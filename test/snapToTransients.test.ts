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
import {
  arrangementClipsUsingMedia,
  arrangementPrimeSnapTransients,
  arrangementRememberSourcePeaks
} from '../src/renderer/src/components/music/ArrangementHandlers'
import type { MusicClip, MusicSection } from '../src/shared/music/model'

const map = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)

/** Minimal localStorage so Labs flags can be toggled in unit tests. */
function stubLabsLocalStorage(): { set(on: boolean): void } {
  const store: Record<string, string> = {}
  const ls = {
    getItem: (k: string) => (k in store ? store[k]! : null),
    setItem: (k: string, v: string) => {
      store[k] = String(v)
    },
    removeItem: (k: string) => {
      delete store[k]
    }
  }
  Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true })
  return {
    set(on: boolean) {
      store['montage.labs.flags'] = JSON.stringify({ [SNAP_TO_TRANSIENTS_LABS_ID]: on })
    }
  }
}

function peakHitEnvelope(blockFrames: number, blocks: number, hitAt: number): Int16Array {
  const peaks = new Int16Array(blocks * 4)
  for (let b = 0; b < blocks; b++) {
    const v = b >= hitAt ? 20000 : 100
    const i = b * 4
    peaks[i] = -v
    peaks[i + 1] = v
    peaks[i + 2] = -v
    peaks[i + 3] = v
  }
  return peaks
}

function audioClip(id: string, mediaId: string, start: number, sourceStart: number, length: number): MusicClip {
  return {
    id,
    media: { kind: 'music', id: mediaId },
    start,
    sourceStart,
    length,
    fadeIn: 0,
    fadeOut: 0,
    gainDb: 0,
    anchor: 'musical'
  }
}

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

test('rememberSourcePeaks + primeSnapTransients after waveform peaks (Labs on)', () => {
  const labs = stubLabsLocalStorage()
  clearTransientCache()
  const blockFrames = 512
  const blocks = 40
  const hitAt = 20
  const peaks = peakHitEnvelope(blockFrames, blocks, hitAt)
  const clip = audioClip('c1', 'm1', 0, 0, blocks * blockFrames)
  const section: MusicSection = {
    sampleRate: 48000,
    tracks: [{ id: 't1', name: 'Audio', type: 'audio', clips: [clip] }]
  } as MusicSection

  assert.deepEqual(arrangementClipsUsingMedia(section, 'm1'), [clip])
  assert.deepEqual(arrangementClipsUsingMedia(section, 'other'), [])

  labs.set(false)
  arrangementRememberSourcePeaks('m1', { blockFrames, data: peaks }, [clip])
  assert.deepEqual(getActiveSnapTransients(), [])
  assert.equal(getSourceTransients(transientCacheKey('m1', 0)), undefined)

  labs.set(true)
  arrangementRememberSourcePeaks('m1', { blockFrames, data: peaks }, [clip])
  const expected = hitAt * blockFrames
  assert.deepEqual(getSourceTransients(transientCacheKey('m1', blockFrames)), [expected])
  assert.deepEqual(getSourceTransients(transientCacheKey('m1', 0)), [expected])
  assert.deepEqual(getActiveSnapTransients(), [expected])

  // Selecting Snap → Transients (prime with empty selection clears; with clip id rebuilds from cache)
  arrangementPrimeSnapTransients(section, [], 48000)
  assert.deepEqual(getActiveSnapTransients(), [])
  arrangementPrimeSnapTransients(section, ['c1'], 48000)
  assert.deepEqual(getActiveSnapTransients(), [expected])
  assert.equal(snapSample(expected - 100, 'transients', map), expected)

  clearTransientCache()
  labs.set(false)
})
