// FIX-REVIEW-1.6.16 M1 / M2 / M3 / L14: Fit to length has a cost bound; outdated analyses are detected again; a tempo
// change after hand-edited beats is refused with the reason; removing the bar-start beat keeps a nearby bar start.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FIT_LIMITS, fitToLength, planIsValid, type FitInput } from '../src/shared/music/fitToLength'
import {
  analysisOutdated, boundBeats, effectiveMusic, MAX_BEATS_PER_SECOND, TEMPO_LOCKED_BY_BEATS, tempoCorrection
} from '../src/shared/music/musicAnalysisStore'
import { editMoveBeat, editRemoveBeat } from '../src/shared/music/beatEdits'
import type { AnalysisData } from '../src/shared/music/analysis'

const SR = 8000

function oneChord(seconds: number, bpm: number): FitInput {
  const len = seconds * SR
  const beat = (60 * SR) / bpm
  const downbeats: number[] = []
  for (let s = beat * 4; s < len; s += beat * 4) downbeats.push(Math.round(s))
  return {
    sampleRate: SR,
    lengthSamples: len,
    downbeats,
    chords: [{ startSample: 0, endSample: len, root: 0, quality: 'maj' }],
    barLevelsDb: downbeats.map(() => -12)
  }
}

for (const [label, bpm] of [['400 bpm', 400], ['100k beats (10k bpm grid)', 10000]] as const) {
  test(`M1: a one-chord, equal-level 10-minute song at ${label} plans in under 1 s with bounded candidates`, () => {
    const inp = oneChord(600, bpm)
    for (const target of [400 * SR, 900 * SR]) {
      const stats = { candidates: 0 }
      const t0 = performance.now()
      const plans = fitToLength(inp, target, { stats })
      const ms = performance.now() - t0
      assert.ok(ms < 1000, `${label} target ${target / SR}s took ${ms.toFixed(0)} ms`)
      const pairs = (FIT_LIMITS.maxBoundaries * (FIT_LIMITS.maxBoundaries - 1)) / 2
      assert.ok(stats.candidates <= 2 * 8 * pairs + 1, `${stats.candidates} candidates`)
      assert.ok(plans.length >= 1 && plans.every(planIsValid))
    }
  })
}

const data = (extra: Partial<AnalysisData> = {}): AnalysisData =>
  ({ sampleRate: SR, hopSize: 1, lengthSamples: 10 * SR, tempoBpm: 120, tempoConfidence: 0.9, beats: Array.from({ length: 20 }, (_, k) => k * 4000), key: null, chords: [], ...extra }) as AnalysisData

test('M2: a v1 detection without onsets / bar starts is outdated (Analyse again); a current one is not', () => {
  const old = data()
  assert.equal(analysisOutdated(old), true)
  assert.equal(effectiveMusic(old, { bpm: 100 }).outdated, true)
  const now = data({ onsets: [], downbeats: [0, 16000], beatsPerBar: 4, downbeatConfidence: 0.8 })
  assert.equal(analysisOutdated(now), false)
  assert.equal(effectiveMusic(now, null).outdated, undefined)
})

test('M3: after a beat move, Halve is refused with the reason; without beat edits it changes the grid', () => {
  const d = data({ onsets: [], downbeats: [0, 16000], beatsPerBar: 4, downbeatConfidence: 0.8 })
  const m0 = effectiveMusic(d, null)
  const ok = tempoCorrection(m0, 60)
  assert.equal(ok.ok, true)
  if (ok.ok) assert.notDeepEqual(effectiveMusic(d, ok.correction).beats, m0.beats)
  const moved = editMoveBeat(m0, 3, 12500)!
  const m1 = effectiveMusic(d, moved)
  const r = tempoCorrection(m1, 60)
  assert.deepEqual(r, { ok: false, reason: TEMPO_LOCKED_BY_BEATS })
})

test('M1: hand-edited beats are bounded by the audio length', () => {
  const len = 10 * SR
  const many = Array.from({ length: 5000 }, (_, k) => k * 20)
  const b = boundBeats(many, len, SR)
  assert.equal(b.length, 10 * MAX_BEATS_PER_SECOND + 1)
  assert.deepEqual(boundBeats([5, len - 1, len, len + 9], len, SR), [5, len - 1])
  const m = effectiveMusic(data({ onsets: [] }), { beats: many })
  assert.ok(m.beats.length <= 10 * MAX_BEATS_PER_SECOND + 1)
})

test('L14: removing the bar-start beat moves the bar start to the next beat', () => {
  const d = data({ onsets: [], downbeats: [8000, 24000], beatsPerBar: 4, downbeatConfidence: 0.8 })
  const m = effectiveMusic(d, { downbeatSample: 8000, beatsPerBar: 4 })
  assert.equal(m.downbeats[0] % 4000, 0)
  const idx = m.beats.indexOf(8000)
  const c = editRemoveBeat(m, idx)!
  assert.equal(c.downbeatSample, 12000)
  const after = effectiveMusic(d, c)
  assert.ok(after.downbeats.includes(12000))
})
