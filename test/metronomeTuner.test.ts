// MU-7: tempo-map metronome click positions and the chromatic tuner's pitch detection (pure logic; native routing is a follow-up).
import assert from 'node:assert/strict'
import test from 'node:test'
import { serializeGraph, validateGraphDescription } from '../src/shared/audioGraph'
import { countInClicks, MetronomeError, planClicks } from '../src/shared/music/metronome'
import { planRecording } from '../src/shared/music/punch'
import { TempoMap } from '../src/shared/music/timebase'
import { describePitch, detectPitch } from '../src/shared/music/tuner'

const sig44 = [{ bar: 1, num: 4, den: 4 }]
const flat = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: sig44 }, 48000) // beat = 24000

test('click plan goes into the graph description (native format) and bad lists are refused', () => {
  const levelNum = { accent: 0, beat: 1, sub: 2 } as const
  const clicks = planClicks(flat, { subdivision: 2 }, 0, 48000).map((c): [number, number] => [c.sample, levelNum[c.level]])
  const g = validateGraphDescription({ master: 1, clicks, clickGain: 0.5, tracks: [] })
  assert.equal(g.ok, true)
  if (g.ok) assert.deepEqual(JSON.parse(serializeGraph(g.value)).clicks, clicks)
  assert.equal(validateGraphDescription({ master: 1, clicks: [[10, 0], [5, 1]], tracks: [] }).ok, false)
  assert.equal(validateGraphDescription({ master: 1, clicks: [[10, 3]], tracks: [] }).ok, false)
  assert.equal(validateGraphDescription({ master: 1, clicks: [[1.5, 0]], tracks: [] }).ok, false)
  assert.equal(validateGraphDescription({ master: 1, clickGain: 2, tracks: [] }).ok, false)
  assert.ok(!serializeGraph({ master: 1, tracks: [] }).includes('click')) // a graph without clicks serialises exactly as before
})

test('beats at 120 bpm: accent on beat 1, exact sample positions', () => {
  const c = planClicks(flat, { subdivision: 1 }, 0, 96000 * 2)
  assert.deepEqual(c.map(x => x.sample), [0, 24000, 48000, 72000, 96000, 120000, 144000, 168000])
  assert.deepEqual(c.slice(0, 5).map(x => x.level), ['accent', 'beat', 'beat', 'beat', 'accent'])
})

test('subdivisions and an accent pattern with a silent beat', () => {
  const c = planClicks(flat, { subdivision: 2, accents: ['strong', 'off', 'normal', 'off'] }, 0, 96000)
  assert.deepEqual(c.map(x => [x.sample, x.level]), [[0, 'accent'], [12000, 'sub'], [36000, 'sub'], [48000, 'beat'], [60000, 'sub'], [84000, 'sub']])
  const t = planClicks(flat, { subdivision: 3 }, 0, 24000)
  assert.deepEqual(t.map(x => x.sample), [0, 8000, 16000])
})

test('follows a tempo change and a signature change', () => {
  const tm = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }, { tick: 1920, bpm: 60 }], sig: [{ bar: 1, num: 4, den: 4 }, { bar: 2, num: 3, den: 4 }] }, 48000)
  const c = planClicks(tm, { subdivision: 1 }, 0, 96000 + 3 * 48000)
  assert.deepEqual(c.map(x => x.sample), [0, 24000, 48000, 72000, 96000, 144000, 192000])
  assert.deepEqual(c.map(x => x.level), ['accent', 'beat', 'beat', 'beat', 'accent', 'beat', 'beat'])
})

test('range start in the middle of a bar and rejects bad input', () => {
  assert.deepEqual(planClicks(flat, { subdivision: 1 }, 30000, 100000).map(x => x.sample), [48000, 72000, 96000])
  assert.throws(() => planClicks(flat, { subdivision: 0 }, 0, 10), MetronomeError)
  assert.throws(() => planClicks(flat, { subdivision: 1 }, 10, 5), MetronomeError)
})

test('count-in clicks come from the record plan (D3) and end exactly at playFrom', () => {
  const p = planRecording(flat, { start: { samples: 96000 }, countInBeats: 4 })
  const ci = countInClicks(p.countInClicks)
  assert.deepEqual(ci.map(x => x.sample), [0, 24000, 48000, 72000])
  assert.equal(p.window.origin, 0)
  assert.equal(ci[0].level, 'accent')
})

function sine(hz: number, sr: number, n: number, amp = 0.5): Float32Array {
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) x[i] = amp * Math.sin((2 * Math.PI * hz * i) / sr)
  return x
}

test('tuner: guitar and vocal pitches within 2 cents; cents offset is signed', () => {
  for (const [hz, name] of [[82.41, 'E2'], [110, 'A2'], [196, 'G3'], [329.63, 'E4'], [440, 'A4'], [880, 'A5']] as const) {
    const r = detectPitch(sine(hz, 48000, 8192), 48000)
    assert.ok(r, `${hz} detected`)
    assert.equal(r.name, name)
    assert.ok(Math.abs(r.hz - hz) / hz < 0.002, `${hz} -> ${r.hz}`)
    assert.ok(Math.abs(r.cents) < 2, `${hz} cents ${r.cents}`)
  }
  const sharp = detectPitch(sine(440 * Math.pow(2, 20 / 1200), 48000, 8192), 48000)
  assert.ok(sharp && Math.abs(sharp.cents - 20) < 2)
  const flatN = detectPitch(sine(440 * Math.pow(2, -30 / 1200), 48000, 8192), 48000)
  assert.ok(flatN && Math.abs(flatN.cents + 30) < 2)
  assert.equal(describePitch(261.6256).name, 'C4')
})

test('tuner: harmonic-rich tone keeps its fundamental; silence and noise give no pitch', () => {
  const x = new Float32Array(8192)
  for (let i = 0; i < x.length; i++) x[i] = 0.4 * Math.sin((2 * Math.PI * 110 * i) / 48000) + 0.3 * Math.sin((2 * Math.PI * 220 * i) / 48000) + 0.2 * Math.sin((2 * Math.PI * 330 * i) / 48000)
  const r = detectPitch(x, 48000)
  assert.ok(r && r.name === 'A2' && Math.abs(r.cents) < 3)
  assert.equal(detectPitch(new Float32Array(8192), 48000), null)
  let seed = 1
  const noise = new Float32Array(8192).map(() => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 2 ** 32 - 0.5) * 0.8 })
  assert.equal(detectPitch(noise, 48000), null)
  assert.equal(detectPitch(sine(440, 48000, 100), 48000), null)
})
