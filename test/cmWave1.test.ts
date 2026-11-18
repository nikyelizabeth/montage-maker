import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  beatTimes,
  energyCurve,
  existingCuts,
  footageSpans,
  mergeSpans,
  nextSuggestion,
  sectionCoverage,
  suggestCuts,
  suggestionKey,
  totalCoverage
} from '../src/renderer/src/store/musicVideo/cmWave1'

const SR = 48000

/** Peaks for `seconds` of audio, 100 blocks per second, level per second from `levels` (0..1). */
function peaks(levels: number[]): { blockFrames: number; data: Int16Array } {
  const bf = SR / 100
  const data = new Int16Array(levels.length * 100 * 4)
  levels.forEach((lv, s) => {
    for (let k = 0; k < 100; k++) {
      const i = (s * 100 + k) * 4
      const v = Math.round(lv * 32767)
      data[i] = -v
      data[i + 1] = v
      data[i + 2] = -v
      data[i + 3] = v
    }
  })
  return { blockFrames: bf, data }
}

test('energyCurve: loud part is 1, quiet part lower, placed at the clip start, silence is zero', () => {
  const p = peaks([0.1, 0.1, 0.8, 0.8])
  const curve = energyCurve([{ start: 2 * SR, length: 4 * SR, sourceStart: 0, gainDb: 0, peaks: p }], SR, 8, 0.5)
  assert.equal(curve.length, 16)
  assert.equal(curve[0], 0) // before the clip
  assert.ok(Math.abs(Math.max(...curve) - 1) < 1e-6)
  assert.ok(curve[5]! < 0.2) // 2.5 s: the quiet second
  assert.ok(curve[10]! > 0.9) // 5 s: the loud part
  assert.equal(curve[15], 0) // after the clip (smoothing only reaches one bin)
  assert.deepEqual([...energyCurve([], SR, 4, 0.5)], new Array(8).fill(0))
})

test('energyCurve: sourceStart trims the source and two overlapping clips add up', () => {
  const p = peaks([0.9, 0.2, 0.2, 0.2])
  const trimmed = energyCurve([{ start: 0, length: 2 * SR, sourceStart: SR, gainDb: 0, peaks: p }], SR, 2, 0.5)
  assert.ok(trimmed.every((v) => v > 0.9)) // only the even 0.2 part plays: flat after normalising
  const flat = peaks([0.2, 0.2])
  const two = energyCurve(
    [
      { start: 0, length: 2 * SR, sourceStart: 0, gainDb: 0, peaks: flat },
      { start: SR, length: SR, sourceStart: 0, gainDb: 0, peaks: flat }
    ],
    SR,
    2,
    0.5
  )
  assert.ok(two[0]! < 0.6 && two[3]! > 0.99)
})

const scene = (start: number, duration: number, clips: Array<{ start: number; duration: number; sourceId?: string | null }>, extra: Record<string, unknown> = {}) => ({
  id: `s${start}`,
  start,
  duration,
  panels: [{ id: 'p', index: 0, mirrorOf: null, offset: 0, clips: clips.map((c, i) => ({ id: `c${i}`, sourceId: c.sourceId === undefined ? 'm' : c.sourceId, start: c.start, duration: c.duration })), ...extra }]
})

test('footageSpans and coverage: fillers, hidden panels count as gaps; gaps per section', () => {
  const a = { scenes: [scene(0, 10, [{ start: 0, duration: 4 }, { start: 4, duration: 2, sourceId: null }, { start: 6, duration: 4 }]), scene(10, 10, [{ start: 0, duration: 10 }], { hidden: true })] } as never
  assert.deepEqual(footageSpans(a), [[0, 4], [6, 10]])
  const cov = sectionCoverage(
    [
      { name: 'Intro', from: 0, to: 8 },
      { name: 'Verse', from: 8, to: 20 }
    ],
    footageSpans(a)
  )
  assert.equal(cov[0]!.covered, 6 / 8)
  assert.deepEqual(cov[0]!.gaps, [[4, 6]])
  assert.deepEqual(cov[1]!.gaps, [[10, 20]])
  assert.ok(Math.abs(cov[1]!.covered - 2 / 12) < 1e-9)
  assert.ok(Math.abs(totalCoverage(cov) - 8 / 20) < 1e-9)
  assert.equal(totalCoverage([]), 1)
  // A gap shorter than the minimum is rounding, not missing footage.
  assert.deepEqual(sectionCoverage([{ name: 'A', from: 0, to: 4 }], [[0, 1.9], [2, 4]])[0]!.gaps, [])
  assert.deepEqual(mergeSpans([[2, 3], [0, 1], [0.5, 2.5]]), [[0, 3]])
})

test('existingCuts: clip boundaries inside scenes and scene edges', () => {
  const a = { scenes: [scene(0, 10, [{ start: 0, duration: 4 }, { start: 4, duration: 6 }]), scene(10, 5, [{ start: 0, duration: 5 }])] } as never
  assert.deepEqual(existingCuts(a), [0, 4, 10, 15])
})

test('suggestCuts: section changes always, hits by density, never on existing or dismissed cuts, beat-snapped with bar', () => {
  const beats = beatTimes(0.5, 32) // 120 BPM, 4/4: a bar is 2 s
  const energy = new Float32Array(128) // 0.25 s bins
  for (let b = 0; b < 128; b++) energy[b] = b >= 40 && b < 48 ? 1 : b >= 80 ? 0.85 : 0.2 // hit at 10 s, rise at 20 s
  energy[96] = 0.7 // shallow dip, then a 0.15 rise at 24.5 s (only high density)
  energy[97] = 0.7
  energy[98] = 0.7
  const sections = [
    { name: 'Intro', from: 0, to: 16.1 },
    { name: 'Verse', from: 16.1, to: 32 }
  ]
  const base = { duration: 32, sections, energy, beats, beatsPerBar: 4, existing: [0], dismissed: new Set<string>() }
  const low = suggestCuts({ ...base, density: 'low' })
  assert.deepEqual(
    low.map((s) => [s.t, s.reason, s.bar]),
    [
      [10, 'hit', 6],
      [16, 'section', 9],
      [20, 'hit', 11]
    ]
  )
  const high = suggestCuts({ ...base, density: 'high' })
  assert.ok(high.length > low.length)
  assert.ok(high.some((s) => s.t === 24.5))
  assert.ok(!suggestCuts({ ...base, density: 'medium' }).some((s) => s.t === 24.5))
  // Existing cut at 10 s and a dismissed 20 s suggestion drop both.
  const left = suggestCuts({ ...base, density: 'low', existing: [10.1], dismissed: new Set([suggestionKey(20)]) })
  assert.deepEqual(left.map((s) => s.t), [16])
  // No energy and no grid: only the section change, unsnapped.
  assert.deepEqual(suggestCuts({ ...base, energy: [], beats: [], density: 'medium' }).map((s) => [s.t, s.bar]), [[16.1, undefined]])
  // L7: a bad meter never gives Infinity/NaN bar numbers.
  for (const beatsPerBar of [0, -3, Number.NaN]) {
    for (const s of suggestCuts({ ...base, beatsPerBar, density: 'high' })) assert.ok(s.bar === undefined || Number.isFinite(s.bar), `${beatsPerBar}: bar ${s.bar}`)
  }
})

test('nextSuggestion wraps around', () => {
  const list = [
    { t: 2, reason: 'hit' as const, strength: 1 },
    { t: 5, reason: 'hit' as const, strength: 1 }
  ]
  assert.equal(nextSuggestion(list, null)!.t, 2)
  assert.equal(nextSuggestion(list, 2)!.t, 5)
  assert.equal(nextSuggestion(list, 5)!.t, 2)
  assert.equal(nextSuggestion([], 1), null)
})
