import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyHitEffects, detectHits, hitKey, hitTransition } from '../src/renderer/src/store/musicVideo/cmWave2'
import type { Arrangement } from '../src/shared/montage/model'

/** 20 bins a second: quiet bed 0.2 with a 1.0 spike (one bin) at each second in `spikes`. */
function curve(seconds: number, spikes: number[], bed = 0.2): Float32Array {
  const e = new Float32Array(seconds * 20).fill(bed)
  for (const s of spikes) e[Math.round(s * 20)] = 1
  return e
}

test('detectHits: finds each spike once, labels bar/beat from the grid, nothing in a flat curve', () => {
  const beats = Array.from({ length: 16 }, (_, k) => k * 0.5) // 120 bpm, 4/4
  const hits = detectHits({ energy: curve(8, [1, 2, 4.5]), duration: 8, beats, beatsPerBar: 4, sensitivity: 'medium' })
  assert.deepEqual(
    hits.map((h) => h.t),
    [1, 2, 4.5]
  )
  assert.equal(hits[0]!.bar, 1)
  assert.equal(hits[0]!.beat, 3)
  assert.equal(hits[2]!.bar, 3)
  assert.equal(hits[2]!.beat, 2)
  assert.ok(hits.every((h) => h.strength > 0.5 && h.strength <= 1))
  assert.deepEqual(detectHits({ energy: curve(8, []), duration: 8, beats, beatsPerBar: 4, sensitivity: 'high' }), [])
})

test('detectHits: sensitivity sets the threshold; near-silence and close neighbours are dropped', () => {
  const e = new Float32Array(160).fill(0.2)
  e[20] = 0.35 // rise 0.15: only "high"
  e[60] = 1 // strong
  e[62] = 0.95 // 0.1 s later, weaker: merged into the strong one
  e.fill(0, 94, 100)
  e.fill(0.13, 100) // a rise of 0.13 out of silence, but the song stays near silent from there on
  const base = { energy: e, duration: 8, beats: [] as number[], beatsPerBar: 4 }
  assert.deepEqual(
    detectHits({ ...base, sensitivity: 'low' }).map((h) => h.t),
    [3]
  )
  assert.deepEqual(
    detectHits({ ...base, sensitivity: 'high' }).map((h) => h.t),
    [1, 3]
  )
  assert.equal(hitKey(2.00049), '2.000')
})

test('hitTransition: kind per effect, half a beat at most, never under two frames', () => {
  assert.deepEqual(hitTransition('zoom', 1, 30), { kind: 'pulseZoom', duration: 0.3, intensity: 0.35 })
  assert.deepEqual(hitTransition('flash', 0, 30), { kind: 'fade', duration: 0.16, color: '#ffffff' })
  assert.equal(hitTransition('swell', 0.5, 30).duration, 0.25)
  assert.equal(hitTransition('zoom', 0.01, 25).duration, 0.08)
})

/** One scene 0..10 s, one panel with a 10 s clip `a`, plus a filler panel. */
function arrangement(): Arrangement {
  return {
    scenes: [
      {
        id: 's1',
        start: 0,
        duration: 10,
        panels: [
          { id: 'p1', offset: 0, mirrorOf: null, clips: [{ id: 'a', sourceId: 'm1', start: 0, duration: 10, hold: 0 }] },
          { id: 'p2', offset: 0, mirrorOf: null, clips: [{ id: 'f', sourceId: null, start: 0, duration: 10, hold: 0 }] }
        ]
      }
    ]
  } as unknown as Arrangement
}

test('applyHitEffects: splits at each hit, puts the transition on the new join, keeps total time, skips fillers and edges', () => {
  const a = arrangement()
  const tx = hitTransition('zoom', 0.5, 30)
  const r = applyHitEffects(a, [6, 2, 0, 12], tx, 30, new Map())
  assert.deepEqual(r, { applied: 2, split: 2, skipped: 2, replaced: 0 })
  const clips = a.scenes[0]!.panels[0]!.clips
  assert.deepEqual(
    clips.map((c) => [c.start, c.duration]),
    [
      [0, 2],
      [2, 4],
      [6, 4]
    ]
  )
  assert.equal(clips.reduce((n, c) => n + c.duration, 0), 10)
  for (const c of clips.slice(1)) {
    const rule = (c as unknown as { effects: { transition: { mode: string; value: { options: unknown[] } } } }).effects.transition
    assert.equal(rule.mode, 'override')
    assert.deepEqual(rule.value.options, [tx])
  }
  // The filler panel is never split.
  assert.equal(a.scenes[0]!.panels[1]!.clips.length, 1)
  // Applying again at an existing join reuses it (no new split).
  const again = applyHitEffects(a, [2], hitTransition('flash', 0.5, 30), 30, new Map())
  // L12: the join already had its own transition; the result says it was replaced.
  assert.deepEqual(again, { applied: 1, split: 0, skipped: 0, replaced: 1 })
  assert.equal(a.scenes[0]!.panels[0]!.clips.length, 3)
})

test('M3: applyHitEffects leaves a locked lane unchanged; hits only on locked lanes count as skipped', () => {
  const a = arrangement()
  const lane = a.scenes[0]!.panels[0]! as { locked?: boolean }
  lane.locked = true
  const before = structuredClone(a)
  const r = applyHitEffects(a, [2, 6], hitTransition('zoom', 0.5, 30), 30, new Map())
  assert.deepEqual(r, { applied: 0, split: 0, skipped: 2, replaced: 0 })
  assert.deepEqual(a, before)
  // Unlocked again: Apply works on it.
  lane.locked = false
  assert.equal(applyHitEffects(a, [2], hitTransition('zoom', 0.5, 30), 30, new Map()).applied, 1)
})
