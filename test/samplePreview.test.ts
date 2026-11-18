import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_RATIO, MIN_RATIO } from '../src/shared/music/stretchDsp'
import {
  DEFAULT_SAMPLE_PREVIEW_TOGGLES,
  parseLoopKeyRoot,
  planSyncedSamplePreview,
  projectBpmAtZero,
  projectKeyRoot,
  ratioFromBpms,
  sanitizeSamplePreviewToggles,
  samplePreviewNeedsStretch,
  semitonesFromPitchClasses
} from '../src/shared/music/samplePreview'

test('sanitize toggles: only explicit true enables sync', () => {
  assert.deepEqual(sanitizeSamplePreviewToggles(null), DEFAULT_SAMPLE_PREVIEW_TOGGLES)
  assert.deepEqual(sanitizeSamplePreviewToggles({ syncTempo: 1, syncKey: 'yes' }), {
    syncTempo: false,
    syncKey: false
  })
  assert.deepEqual(sanitizeSamplePreviewToggles({ syncTempo: true, syncKey: true }), {
    syncTempo: true,
    syncKey: true
  })
})

test('ratioFromBpms stretches loop BPM to project BPM within E9 limits', () => {
  assert.equal(ratioFromBpms(120, 120), 1)
  assert.ok(Math.abs(ratioFromBpms(100, 150) - 2 / 3) < 1e-9)
  assert.equal(ratioFromBpms(150, 75), 2)
  assert.equal(ratioFromBpms(200, 20), MAX_RATIO)
  assert.equal(ratioFromBpms(20, 200), MIN_RATIO)
  assert.equal(ratioFromBpms(undefined, 120), 1)
})

test('semitonesFromPitchClasses uses the shortest signed distance', () => {
  assert.equal(semitonesFromPitchClasses(0, 0), 0)
  assert.equal(semitonesFromPitchClasses(0, 2), 2)
  assert.equal(semitonesFromPitchClasses(0, 11), -1)
  assert.equal(semitonesFromPitchClasses(11, 0), 1)
  assert.equal(semitonesFromPitchClasses(undefined, 0), 0)
  assert.equal(semitonesFromPitchClasses(0, null), 0)
})

test('project helpers read tempo map and keySig text', () => {
  assert.equal(projectBpmAtZero([{ tick: 0, bpm: 140 }]), 140)
  assert.equal(projectBpmAtZero([]), 120)
  assert.equal(projectKeyRoot('Am'), 9)
  assert.equal(projectKeyRoot('C major'), 0)
  assert.equal(projectKeyRoot(null), null)
  assert.equal(parseLoopKeyRoot('F#'), 6)
})

test('planSyncedSamplePreview: off toggles stay neutral', () => {
  const p = planSyncedSamplePreview(
    { syncTempo: false, syncKey: false },
    { bpm: 90, keyRoot: 0 },
    { bpm: 120, keyRoot: 2 }
  )
  assert.equal(p.ok, true)
  if (!p.ok) return
  assert.equal(p.needsStretch, false)
  assert.equal(p.settings.ratio, 1)
  assert.equal(p.settings.semitones, 0)
  assert.equal(samplePreviewNeedsStretch({ syncTempo: false, syncKey: false }, { bpm: 90 }, { bpm: 120, keyRoot: null }), false)
})

test('planSyncedSamplePreview: tempo sync alone', () => {
  const p = planSyncedSamplePreview(
    { syncTempo: true, syncKey: false },
    { bpm: 100 },
    { bpm: 150, keyRoot: null }
  )
  assert.equal(p.ok, true)
  if (!p.ok) return
  // E9 ratio = output length / base length: faster project → shorter loop.
  assert.ok(Math.abs(p.ratio - 2 / 3) < 1e-9)
  assert.equal(p.needsStretch, true)
  assert.match(p.summary, /100 → 150 BPM \(0\.667×\)/)
  // A 2 s loop at 100 BPM previewed in a 150 BPM project lasts about 1.333 s.
  assert.ok(Math.abs(2 * p.ratio - 4 / 3) < 1e-9)
})

test('planSyncedSamplePreview: key sync alone', () => {
  const p = planSyncedSamplePreview(
    { syncTempo: false, syncKey: true },
    { keyRoot: 0 },
    { bpm: 120, keyRoot: 2 }
  )
  assert.equal(p.ok, true)
  if (!p.ok) return
  assert.equal(p.semitones, 2)
  assert.equal(p.needsStretch, true)
  assert.match(p.summary, /C → D/)
})

test('planSyncedSamplePreview refuses missing BPM or key when sync is on', () => {
  const noBpm = planSyncedSamplePreview({ syncTempo: true, syncKey: false }, {}, { bpm: 120, keyRoot: null })
  assert.equal(noBpm.ok, false)
  const noKey = planSyncedSamplePreview({ syncTempo: false, syncKey: true }, { keyRoot: 0 }, { bpm: 120, keyRoot: null })
  assert.equal(noKey.ok, false)
})
