import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compRegions, picksWithNewPick, picksWithoutRange, regionAt, stepTake, type Comp, type MusicTake } from '../src/shared/music/comping'
import { detectPitch, hzToMidi, isNeutralTune, pitchCorrect, snapMidi, tuneProblem, type PitchTune } from '../src/shared/music/pitchCorrect'

import { isNeutral, settingsProblem, stretchKey } from '../src/shared/music/clipStretch'
import { readMusic } from '../src/shared/music/model'
import { availableTemplates, starterMusicSection } from '../src/shared/music/starter'

const SR = 48000

function take(id: string, start: number, length: number): MusicTake {
  return { id, sourceId: `s-${id}`, sourceStart: 0, start, length }
}

function comp(takes: MusicTake[], picks: Array<[string, number, number]>): Comp {
  return { id: 'c', trackId: 't', regions: compRegions(takes, picks.map(([takeId, start, end]) => ({ takeId, start, end }))), fadeLength: 0, fadeCurve: 'linear' }
}

test('comp: pick then unpick gives the expected region list', () => {
  const takes = [take('a', 0, 1000), take('b', 0, 1000)]
  const c1 = comp(takes, [['a', 0, 1000]])
  assert.deepEqual(c1.regions.map((r) => [r.takeId, r.start, r.end]), [['a', 0, 1000]])
  const picks = picksWithNewPick(takes, c1, { takeId: 'b', start: 300, end: 600 }, 0)
  const c2 = { ...c1, regions: compRegions(takes, picks) }
  assert.deepEqual(c2.regions.map((r) => [r.takeId, r.start, r.end]), [['a', 0, 300], ['b', 300, 600], ['a', 600, 1000]])
  // Unpick the middle: a hole, nothing else changes.
  const c3 = { ...c2, regions: compRegions(takes, picksWithoutRange(c2, 300, 600)) }
  assert.deepEqual(c3.regions.map((r) => [r.takeId, r.start, r.end]), [['a', 0, 300], ['a', 600, 1000]])
  // Unpick that straddles regions trims both.
  const c4 = { ...c2, regions: compRegions(takes, picksWithoutRange(c2, 200, 700)) }
  assert.deepEqual(c4.regions.map((r) => [r.takeId, r.start, r.end]), [['a', 0, 200], ['a', 700, 1000]])
  assert.throws(() => picksWithoutRange(c2, 5, 5))
  assert.equal(regionAt(c2, 450)?.takeId, 'b')
  assert.equal(regionAt(c3, 450), undefined)
})

test('comp: stepping a region through the lane takes (keyboard) wraps and skips takes that do not cover it', () => {
  const takes = [take('a', 0, 1000), take('b', 0, 1000), take('c', 500, 1000)]
  const region = { takeId: 'a', start: 100, end: 400 }
  assert.equal(stepTake(takes, ['a', 'b', 'c'], region, 1), 'b')
  assert.equal(stepTake(takes, ['a', 'b', 'c'], region, -1), 'b') // c does not cover 100..400: wraps a -> b
  assert.equal(stepTake(takes, ['a', 'b', 'c'], { takeId: 'b', start: 600, end: 900 }, 1), 'c')
  assert.equal(stepTake(takes, ['a'], region, 1), 'a')
})

function sine(freq: number, seconds: number): Float32Array {
  const n = Math.round(seconds * SR)
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) x[i] = 0.5 * Math.sin((2 * Math.PI * freq * i) / SR)
  return x
}

function freqOf(x: Float32Array): number {
  const a = Math.floor(x.length * 0.2)
  const b = Math.floor(x.length * 0.8)
  const cross: number[] = []
  for (let i = a; i < b; i++) {
    const p = x[i - 1]!
    const q = x[i]!
    if (p < 0 && q >= 0) cross.push(i - 1 + -p / (q - p))
  }
  return ((cross.length - 1) * SR) / (cross[cross.length - 1]! - cross[0]!)
}

const cents = (f: number, ref: number): number => 1200 * Math.log2(f / ref)
const tune = (over: Partial<PitchTune> = {}): PitchTune => ({ scale: 'chromatic', key: 0, amount: 100, speed: 100, ...over })

test('snap: chromatic and scale snapping', () => {
  assert.equal(snapMidi(69.3, 'chromatic', 0), 69)
  assert.equal(snapMidi(61.4, 'major', 0), 62) // C# is not in C major: nearest D (or C); 61.4 is closer to 62
  assert.equal(snapMidi(63.4, 'minor', 0), 63) // Eb is in C minor
  assert.equal(snapMidi(66, 'major', 7), 66) // F# is in G major
  assert.equal(tuneProblem(tune()), null)
  assert.ok(tuneProblem(tune({ amount: 101 })))
  assert.ok(tuneProblem({ ...tune(), scale: 'dorian' }))
})

test('pitch detection finds a 220 Hz sine within 1 cent', () => {
  const t = detectPitch(sine(220, 1), SR)
  const voiced = Array.from(t.f0).filter((f) => f > 0)
  assert.ok(voiced.length > 50)
  const mid = voiced[Math.floor(voiced.length / 2)]!
  assert.ok(Math.abs(cents(mid, 220)) < 1, `${mid}`)
})

test('pitch correction: 440 Hz + 30 cents snaps to 440 Hz within 5 cents at amount 100 %', async () => {
  const off = 440 * 2 ** (30 / 1200)
  const src = sine(off, 2)
  const input = [src, Float32Array.from(src)]
  const before = Buffer.from(src.buffer.slice(0)).toString('hex')
  assert.ok(Math.abs(cents(freqOf(src), 440) - 30) < 1)
  const out = await pitchCorrect(input, tune(), { sampleRate: SR, quality: 'normal' })
  assert.ok(out)
  assert.equal(out.length, 2)
  assert.equal(out[0]!.length, src.length)
  const c = cents(freqOf(out[0]!), 440)
  assert.ok(Math.abs(c) < 5, `off by ${c.toFixed(2)} cents`)
  // Source arrays are untouched.
  assert.equal(Buffer.from(src.buffer).toString('hex'), before)
})

test('pitch correction: amount 0 returns the input unchanged; amount 50 % lands halfway', async () => {
  const off = 440 * 2 ** (30 / 1200)
  const src = sine(off, 1.5)
  assert.ok(isNeutralTune(tune({ amount: 0 })))
  const same = await pitchCorrect([src], tune({ amount: 0 }), { sampleRate: SR })
  assert.ok(same)
  assert.deepEqual(Array.from(same[0]!.subarray(0, 2000)), Array.from(src.subarray(0, 2000)))
  assert.equal(same[0]!.every((v, i) => v === src[i]), true)
  const half = await pitchCorrect([src], tune({ amount: 50 }), { sampleRate: SR, quality: 'normal' })
  assert.ok(half)
  const c = cents(freqOf(half[0]!), 440)
  assert.ok(Math.abs(c - 15) < 5, `halfway should be ~15 cents, got ${c.toFixed(2)}`)
})

test('pitch correction: scale snapping moves C#4 to the major scale note, silence stays silent', async () => {
  const hz = 440 * 2 ** ((61.45 - 69) / 12) // between C#4 and D4, closer to D in C major
  const src = sine(hz, 1.5)
  const out = await pitchCorrect([src], tune({ scale: 'major', key: 0 }), { sampleRate: SR, quality: 'normal' })
  assert.ok(out)
  const midi = hzToMidi(freqOf(out[0]!))
  assert.ok(Math.abs(midi - 62) < 0.05, `got ${midi.toFixed(3)}`)
  const silent = await pitchCorrect([new Float32Array(SR)], tune(), { sampleRate: SR })
  assert.ok(silent && silent[0]!.every((v) => v === 0))
})

test('tune settings: key unchanged when inactive, new key when active, refusals, neutral when amount is 0', () => {
  const base = { media: { kind: 'music' as const, id: 'src' }, sourceStart: 0, length: SR }
  const plain = { ratio: 1, semitones: 0, quality: 'normal' as const }
  const k0 = stretchKey({ id: 'src' }, base, SR, plain)
  assert.equal(stretchKey({ id: 'src' }, base, SR, { ...plain, tune: tune({ amount: 0 }) }), k0)
  const k1 = stretchKey({ id: 'src' }, base, SR, { ...plain, tune: tune() })
  const k2 = stretchKey({ id: 'src' }, base, SR, { ...plain, tune: tune({ amount: 80 }) })
  assert.notEqual(k1, k0)
  assert.notEqual(k1, k2)
  assert.equal(isNeutral({ ...plain, tune: tune({ amount: 0 }) }), true)
  assert.equal(isNeutral({ ...plain, tune: tune() }), false)
  assert.equal(settingsProblem({ ...plain, tune: tune() }, SR), null)
  assert.ok(settingsProblem({ ...plain, tune: { ...tune(), amount: 200 } }, SR))
})

test('vocal session template loads as a valid project with take lanes and no audio', () => {
  assert.ok(availableTemplates().some((t) => t.id === 'vocal'))
  const s = starterMusicSection({ template: 'vocal' })
  assert.equal(readMusic(s).status, 'ok')
  assert.deepEqual(s.tracks.map((t) => t.name), ['Lead vocal', 'Harmony vocal', 'Backing track'])
  // FIX-DAW-E10 M2: take lanes on the two vocal tracks (their comps play there); the backing track has none.
  assert.deepEqual((s.takeLanes ?? []).map((l) => l.trackId), ['trk-1', 'trk-2'])
  assert.equal(new Set(s.tracks.map((t) => t.name.slice(0, 6))).size, 3, 'names differ in their first characters (mixer strips truncate)')
  assert.equal((s.sources ?? []).length, 0)
  assert.ok(s.tracks.every((t) => (t.clips ?? []).length === 0))
})
