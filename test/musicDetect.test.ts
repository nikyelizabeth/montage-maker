import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chordName, detectMusic, detectTempo, detectKey, keyName, type ChordQuality } from '../src/shared/music/musicDetect'

/**
 * NF-6 labelled fixtures. Every fixture is synthesised here (self-made, deterministic), so the ground truth is exact.
 * Tolerances (labelled): tempo within 0.5 bpm of the label; 95 % of labelled clicks have a beat within 25 ms and the
 * mean signed beat error is within 5 ms; tempo confidence above 0.2 on clicks, below 0.2 on noise; key exact;
 * chords: at least 85 % of the labelled beats carry the labelled chord. The table is printed for the report.
 */
const SR = 48000
const midiHz = (m: number): number => 440 * 2 ** ((m - 69) / 12)

/** A short percussive burst at every beat: decaying partials at 900/1800/3600 Hz, 40 ms. */
function clicks(out: Float32Array, sr: number, bpm: number, offsetSec: number, gain = 0.6): number[] {
  const period = (60 / bpm) * sr
  const len = Math.round(0.04 * sr)
  const truth: number[] = []
  for (let k = 0; ; k++) {
    const start = Math.round(offsetSec * sr + k * period)
    if (start >= out.length) break
    truth.push(start)
    for (let i = 0; i < len && start + i < out.length; i++) {
      const e = Math.exp(-i / (0.006 * sr))
      const t = i / sr
      out[start + i] += gain * e * (Math.sin(2 * Math.PI * 900 * t) + 0.5 * Math.sin(2 * Math.PI * 1800 * t) + 0.25 * Math.sin(2 * Math.PI * 3600 * t))
    }
  }
  return truth
}

/** Sustained chord tones (four harmonics at 1/h^2) from `from` to `to` samples. */
function pad(out: Float32Array, sr: number, notes: number[], from: number, to: number, gain = 0.08): void {
  for (const m of notes) {
    const f = midiHz(m)
    for (let i = from; i < Math.min(to, out.length); i++) {
      const t = i / sr
      const fade = Math.min(1, (i - from) / (0.01 * sr), (to - i) / (0.01 * sr))
      let v = 0
      for (let h = 1; h <= 4; h++) v += Math.sin(2 * Math.PI * f * h * t) / (h * h)
      out[i] += gain * fade * v
    }
  }
}

const STEPS: Record<ChordQuality, number[]> = { maj: [0, 4, 7], min: [0, 3, 7], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10] }
/** Chord voiced around middle C with the root doubled an octave lower. */
const voicing = (root: number, q: ChordQuality): number[] => [48 + root, ...STEPS[q].map((s) => 60 + root + s)]

type Chord = [root: number, q: ChordQuality]
/** A song: a chord per bar of four beats at `bpm`, with clicks on every beat. */
function song(bpm: number, bars: Chord[], sr = SR): { x: Float32Array; beats: number[]; chordAt: (s: number) => string } {
  const beat = (60 / bpm) * sr
  const x = new Float32Array(Math.ceil(bars.length * 4 * beat))
  bars.forEach(([r, q], b) => pad(x, sr, voicing(r, q), Math.round(b * 4 * beat), Math.round((b + 1) * 4 * beat)))
  const beats = clicks(x, sr, bpm, 0, 0.3)
  return { x, beats, chordAt: (s) => { const [r, q] = bars[Math.min(bars.length - 1, Math.floor(s / (4 * beat)))]; return chordName({ root: r, quality: q }) } }
}

const table: string[] = []
const row = (cells: (string | number)[]): void => { table.push(`| ${cells.join(' | ')} |`) }

/** Share of labelled beats with a detected beat within 25 ms, and the mean signed error (detected - label) of those. */
function beatError(found: number[], truth: number[], sr: number): { meanMs: number; hit: number } {
  let sum = 0
  let hit = 0
  for (const t of truth) {
    let best = Infinity
    for (const f of found) if (Math.abs(f - t) < Math.abs(best)) best = f - t
    if (Math.abs(best) <= 0.025 * sr) { hit++; sum += best }
  }
  return { meanMs: hit ? (sum / hit / sr) * 1000 : NaN, hit: hit / truth.length }
}

test('tempo and beats: click tracks 70..160 bpm within 0.5 bpm and 25 ms', () => {
  row(['Fixture', 'Label', 'Detected', 'Conf.', 'Beat hits (25 ms)', 'Mean beat error'])
  row(['---', '---', '---', '---', '---', '---'])
  const cases: [number, number, number][] = [[70, SR, 0.31], [90, SR, 0.1], [100, SR, 0.05], [120, SR, 0.2], [128, 44100, 0.0], [140, SR, 0.12], [160, SR, 0.07], [97.5, 44100, 0.4]]
  for (const [bpm, sr, off] of cases) {
    const x = new Float32Array(20 * sr)
    const truth = clicks(x, sr, bpm, off)
    const t = detectTempo(x, sr)
    assert.ok(t, `no tempo for ${bpm}`)
    const e = beatError(t.beats, truth, sr)
    row([`clicks ${bpm} bpm @ ${sr}`, bpm, t.bpm, t.confidence, `${(e.hit * 100).toFixed(0)} %`, `${e.meanMs.toFixed(1)} ms`])
    assert.ok(Math.abs(t.bpm - bpm) <= 0.5, `tempo ${t.bpm} for label ${bpm}`)
    assert.ok(e.hit >= 0.95, `beat hits ${e.hit} for ${bpm}`)
    assert.ok(Math.abs(e.meanMs) <= 5, `systematic beat offset ${e.meanMs} ms for ${bpm}`)
    assert.ok(t.confidence > 0.2, `confidence ${t.confidence} for ${bpm}`)
  }
})

test('key: I-IV-V-I and i-iv-V-i progressions in six keys', () => {
  row(['Fixture', 'Label', 'Detected', 'Conf.', '', ''])
  const cases: [string, number, 'major' | 'minor', Chord[]][] = [
    ['C major I-IV-V-I', 0, 'major', [[0, 'maj'], [5, 'maj'], [7, 'maj'], [0, 'maj']]],
    ['G major I-IV-V-I', 7, 'major', [[7, 'maj'], [0, 'maj'], [2, 'maj'], [7, 'maj']]],
    ['Eb major I-vi-IV-V', 3, 'major', [[3, 'maj'], [0, 'min'], [8, 'maj'], [10, 'maj'], [3, 'maj']]],
    ['A minor i-iv-V-i', 9, 'minor', [[9, 'min'], [2, 'min'], [4, 'maj'], [9, 'min']]],
    ['E minor i-iv-V-i', 4, 'minor', [[4, 'min'], [9, 'min'], [11, 'maj'], [4, 'min']]],
    ['F# minor i-VI-iv-V', 6, 'minor', [[6, 'min'], [2, 'maj'], [11, 'min'], [1, 'maj'], [6, 'min']]]
  ]
  for (const [name, tonic, mode, bars] of cases) {
    const k = detectKey(song(110, bars).x, SR)
    assert.ok(k, `no key for ${name}`)
    row([name, keyName({ tonic, mode }), keyName(k), k.confidence, '', ''])
    assert.equal(keyName(k), keyName({ tonic, mode }), name)
  }
})

test('chords per beat: triads and sevenths, at least 85 % of labelled beats', () => {
  row(['Fixture', 'Label', 'Detected', 'Mean conf.', 'Beats correct', ''])
  const cases: [string, number, Chord[]][] = [
    ['triads 100 bpm', 100, [[0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj'], [2, 'min'], [4, 'min']]],
    ['sevenths 120 bpm', 120, [[2, 'min7'], [7, '7'], [0, 'maj7'], [9, '7'], [2, 'min7'], [7, '7']]]
  ]
  for (const [name, bpm, bars] of cases) {
    const s = song(bpm, bars)
    const d = detectMusic(s.x, SR)
    let ok = 0
    for (let i = 0; i < s.beats.length; i++) {
      const mid = s.beats[i] + Math.round((30 / bpm) * SR)
      const seg = d.chords.find((c) => c.startSample <= mid && mid < c.endSample)
      if (seg && chordName(seg) === s.chordAt(mid)) ok++
    }
    const labelled = bars.map(([r, q]) => chordName({ root: r, quality: q })).join(' ')
    const found = d.chords.map((c) => chordName(c)).join(' ')
    const conf = d.chords.filter((c) => c.root !== null).reduce((a, c, _i, all) => a + c.confidence / all.length, 0)
    row([name, labelled, found, conf.toFixed(2), `${ok}/${s.beats.length}`, ''])
    assert.ok(ok / s.beats.length >= 0.85, `${name}: ${ok}/${s.beats.length} beats; found ${found}`)
    assert.ok(d.tempo && Math.abs(d.tempo.bpm - bpm) <= 0.5, `${name}: tempo ${d.tempo?.bpm}`)
  }
})

test('silence and noise give no confident answer; same input gives the same output', () => {
  const silent = new Float32Array(5 * SR)
  const d = detectMusic(silent, SR)
  assert.equal(d.tempo, null)
  assert.equal(d.key, null)
  assert.ok(d.chords.every((c) => c.root === null))
  // xorshift32 (exact in 32-bit integer math, so the noise does not cycle early).
  let seed = 2463534242
  const next = (): number => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296 }
  const noise = Float32Array.from({ length: 10 * SR }, () => (next() - 0.5) * 0.2)
  const n = detectMusic(noise, SR)
  row(['white noise 10 s', 'none', `${n.tempo ? n.tempo.bpm : '-'} / ${n.key ? keyName(n.key) : '-'}`, `${n.tempo?.confidence ?? 0} / ${n.key?.confidence ?? 0}`, '', ''])
  assert.ok(!n.tempo || n.tempo.confidence < 0.2, `noise tempo confidence ${n.tempo?.confidence}`)
  assert.ok(!n.key || n.key.confidence < 0.5, `noise key confidence ${n.key?.confidence}`)
  const s = song(120, [[0, 'maj'], [7, 'maj']])
  assert.deepEqual(detectMusic(s.x, SR), detectMusic(s.x, SR))
})

test('refuses input over the length limit and unsupported rates', () => {
  assert.throws(() => detectMusic(new Float32Array(10), 1000), /sample rate/)
  assert.throws(() => detectMusic({ length: 601 * 8000 } as ArrayLike<number>, 8000), /too long/)
})

test('fixture table', () => {
  console.log(['', ...table].join('\n'))
})
