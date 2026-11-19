import { test } from 'node:test'
import assert from 'node:assert/strict'
import { barLevelsDb, fitToLength, nudgeSeam, planClips, planIsValid, renderFit, type FitChord, type FitInput, type FitPlan } from '../src/shared/music/fitToLength'
import { fadeGainAt } from '../src/shared/music/clipGain'

// Synthetic song: 8 kHz, 120 bpm (beat 4000, bar 16000), 2000-sample pickup, 24 bars, 8000-sample tail.
const SR = 8000
const BEAT = 4000
const BAR = 16000
const PICKUP = 2000
const BARS = 24
const LEN = PICKUP + BARS * BAR + 8000
const PHRASE_CHORDS = [0, 0, 5, 0, 5, 0] // C C F C F C, one per 4-bar phrase
const downbeats = Array.from({ length: BARS }, (_, k) => PICKUP + k * BAR)
const beats = Array.from({ length: BARS * 4 }, (_, k) => PICKUP + k * BEAT)
const chords: FitChord[] = PHRASE_CHORDS.map((root, p) => ({ startSample: p === 0 ? 0 : PICKUP + p * 4 * BAR, endSample: p === 5 ? LEN : PICKUP + (p + 1) * 4 * BAR, root, quality: 'maj' }))
const freqOf = (root: number): number => 261.63 * Math.pow(2, root / 12)

/** Tone of the phrase's chord root (amplitude 0.3) plus, if `clicks`, a 20-sample 0.6 burst on every beat. */
function song(clicks: boolean): Float32Array {
  const x = new Float32Array(LEN)
  let phase = 0 // phase-continuous, so the source itself has no steps at chord changes
  for (let n = 0; n < LEN; n++) {
    const c = chords.find((s) => n >= s.startSample && n < s.endSample)!
    x[n] = 0.3 * Math.sin(phase)
    phase += (2 * Math.PI * freqOf(c.root!)) / SR
  }
  if (clicks) for (const b of beats) for (let k = 0; k < 20; k++) x[b + k] += 0.6 * (1 - k / 20)
  return x
}

function input(x: Float32Array, extra: Partial<FitInput> = {}): FitInput {
  return { sampleRate: SR, lengthSamples: LEN, downbeats, chords, barLevelsDb: barLevelsDb([x], downbeats, LEN), ...extra }
}

const chordAt = (s: number): number => chords.find((c) => s >= c.startSample && s < c.endSample)!.root!
const onsets = (y: Float32Array): number[] => {
  const out: number[] = []
  // A click is a jump of about +0.6 (scaled by the crossfade gains at a seam, at least 2 × 0.42); the tone moves < 0.1 per sample.
  for (let n = 1; n < y.length; n++) if (y[n] - y[n - 1] > 0.35 && (out.length === 0 || n - out[out.length - 1] > 100)) out.push(n)
  return out
}
const maxStep = (y: ArrayLike<number>, from = 1, to = y.length): number => {
  let m = 0
  for (let n = Math.max(1, from); n < Math.min(y.length, to); n++) m = Math.max(m, Math.abs(y[n] - y[n - 1]))
  return m
}

test('shortening by exactly one 4-bar-phrase pair gives an exact plan that only jumps between same-chord inner boundaries', () => {
  const x = song(true)
  const target = LEN - 8 * BAR
  const plans = fitToLength(input(x), target)
  assert.ok(plans.length >= 1 && plans.length <= 4)
  const best = plans[0]
  assert.equal(best.ending, 'exact')
  assert.equal(best.planLength, target)
  assert.equal(best.label, '1 cut')
  const inner = [1, 2, 3, 4].map((p) => PICKUP + p * 4 * BAR)
  for (const p of plans) {
    for (const s of p.seams) {
      assert.ok(inner.includes(s.out) && inner.includes(s.in), 'seams only at inner phrase boundaries (intro and outro kept)')
      assert.equal(chordAt(s.out), chordAt(s.in), 'same chord on both sides of a jump')
    }
  }
  const keys = new Set(plans.map((p) => JSON.stringify(p.seams)))
  assert.equal(keys.size, plans.length, 'variations are distinct')
  const [y] = renderFit([x], best)
  assert.equal(y.length, target)
  // Intro untouched up to the first crossfade.
  const firstOut = best.seams[0].out - Math.floor(best.crossfade / 2)
  for (let n = 0; n < firstOut; n += 97) assert.equal(y[n], x[n])
})

test('beat continuity across seams: every output beat is one beat after the last', () => {
  const x = song(true)
  for (const target of [LEN - 8 * BAR, LEN + 16 * BAR]) {
    const [plan] = fitToLength(input(x), target)
    assert.ok(plan.seams.length >= 1)
    const [y] = renderFit([x], plan)
    const o = onsets(y)
    assert.ok(o.length > 40)
    for (let i = 1; i < o.length; i++) assert.ok(Math.abs(o[i] - o[i - 1] - BEAT) <= 2, `beat ${i}: interval ${o[i] - o[i - 1]}`)
  }
})

test('no clicks at seams: equal-power crossfades keep the sample step near the source; a hard cut would not', () => {
  const x = song(false)
  const [plan] = fitToLength(input(x), LEN - 8 * BAR)
  const ref = maxStep(x)
  // Shift the entry point by 0..19 samples to sweep the phase difference at the seam (one tone period is ~31 samples).
  let hardMax = 0
  for (let k = 0; k < 20; k++) {
    const shifted: FitPlan = { ...plan, seams: plan.seams.map((s) => ({ out: s.out, in: s.in + k })) }
    shifted.planLength = plan.planLength - k
    const [y] = renderFit([x], shifted)
    // Up to the song's own end (the synthetic tone stops abruptly there, in the source too).
    const step = maxStep(y, 1, shifted.planLength)
    assert.ok(step <= ref * 1.5, `shift ${k}: max step ${step} vs source ${ref}`)
    // Control: the same seam without a crossfade; at some phase difference the check must see the click.
    const [z] = renderFit([x], { ...shifted, crossfade: 0 })
    hardMax = Math.max(hardMax, maxStep(z))
  }
  assert.ok(hardMax > ref * 2, `detector sees a hard cut (${hardMax} vs source ${ref})`)
})

test('extending repeats a same-chord loop; plans are exact and render to the target', () => {
  const x = song(true)
  const target = LEN + 32 * BAR
  const plans = fitToLength(input(x), target)
  const best = plans[0]
  assert.equal(best.ending, 'exact')
  assert.equal(best.planLength, target)
  for (const s of best.seams) {
    assert.ok(s.out > s.in, 'loops jump back')
    assert.equal(chordAt(s.out), chordAt(s.in))
  }
  assert.equal(renderFit([x], best)[0].length, target)
})

test('a must-keep region is never skipped', () => {
  const x = song(true)
  const pin = { start: PICKUP + 5 * BAR, end: PICKUP + 6 * BAR } // inside phrase 1
  const plans = fitToLength(input(x, { pins: [pin] }), LEN - 8 * BAR)
  for (const p of plans) for (const s of p.seams) if (s.in > s.out) assert.ok(!(pin.start < s.in && pin.end > s.out), `skip ${s.out}->${s.in} covers the pin`)
  assert.ok(plans.some((p) => p.seams.length > 0), 'another same-chord skip is still offered')
})

test('bars whose levels differ more than the threshold are never joined', () => {
  const x = song(true)
  const levels = barLevelsDb([x], downbeats, LEN).map((l, i) => (i >= 12 ? l - 10 : l)) // phrases 3.. 10 dB quieter
  const plans = fitToLength(input(x, { barLevelsDb: levels }), LEN - 8 * BAR)
  for (const p of plans) for (const s of p.seams) assert.ok((s.out < PICKUP + 12 * BAR) === (s.in < PICKUP + 12 * BAR), 'no jump across the level change')
})

test('an unreachable target ends with a fade (longer) or silence (shorter), still exactly the target length', () => {
  const x = song(true)
  const plans = fitToLength(input(x), LEN - 8 * BAR - Math.round(1.3 * SR))
  for (const p of plans) {
    assert.ok(planIsValid(p))
    const [y] = renderFit([x], p)
    assert.equal(y.length, p.targetSamples)
    if (p.ending === 'fade') assert.ok(Math.abs(y[y.length - 1]) < 0.01, 'faded to silence at the end')
    if (p.ending === 'silence') assert.equal(y[y.length - 1], 0)
  }
  assert.ok(plans.some((p) => p.ending !== 'exact'))
})

test('no bars or no allowed jump: only the unchanged song is offered', () => {
  const x = song(true)
  const plans = fitToLength({ ...input(x), downbeats: [], barLevelsDb: [] }, LEN - SR)
  assert.equal(plans.length, 1)
  assert.equal(plans[0].label, 'Unchanged')
  assert.equal(plans[0].ending, 'fade')
  assert.throws(() => fitToLength(input(x), 0), /target length/)
})

test('nudging a seam by whole beats keeps the length at a steady tempo; leaving the beats is refused', () => {
  const x = song(true)
  const [plan] = fitToLength(input(x), LEN - 8 * BAR)
  const n = nudgeSeam(plan, beats, 0, 1)
  assert.ok(n)
  assert.equal(n.seams[0].out, plan.seams[0].out + BEAT)
  assert.equal(n.seams[0].in, plan.seams[0].in + BEAT)
  assert.equal(n.planLength, plan.planLength)
  assert.equal(n.ending, 'exact')
  assert.equal(nudgeSeam(plan, beats, 0, 10_000), null)
  assert.equal(nudgeSeam(plan, beats, 5, 1), null)
})

test('render = the planned clips mixed with the engine fade curve, and is deterministic', () => {
  const x = song(true)
  const [plan] = fitToLength(input(x), LEN + 16 * BAR)
  const a = renderFit([x], plan)[0]
  const b = renderFit([x], plan)[0]
  assert.deepEqual(a, b)
  const manual = new Float32Array(plan.targetSamples)
  for (const c of planClips(plan)) {
    assert.ok(c.fadeIn + c.fadeOut <= c.length)
    for (let k = 0; k < c.length; k++) manual[c.start + k] += x[c.sourceStart + k] * fadeGainAt(k, c.length, c.fadeIn, c.fadeOut, 'equalPower', 'equalPower')
  }
  assert.deepEqual(a, manual)
  // Clips tile the output: each one starts one crossfade before the previous one ends.
  const clips = planClips(plan)
  for (let i = 1; i < clips.length; i++) assert.equal(clips[i].start, clips[i - 1].start + clips[i - 1].length - plan.crossfade)
})
