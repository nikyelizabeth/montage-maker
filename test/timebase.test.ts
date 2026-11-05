import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  TempoMap, TimebaseError, MAX_TEMPO_EVENTS, FPS, defaultSync, frameSpanSamples, framesToSamples, framesToSeconds, framesToTimecode, locateAfterTempoChange,
  musicSampleToVideoFrame, samplesToFrames, samplesToTimecode, secondsToFrames, secondsToSamples, timecodeToFrames, videoFrameToMusicSample, type Fps, type TempoMapData,
} from '../src/shared/music/timebase'

const load = (n: string) => JSON.parse(readFileSync(new URL(`./fixtures/timebase/${n}`, import.meta.url), 'utf8'))
const maps = load('tempo-maps.json').maps as Array<{ name: string; sr: number; map: TempoMapData; cases: Array<{ bbt: number[]; sample: number; tol: number }>; roundTripStep: number; roundTripSeconds: number; roundTripTol: number }>
const frames = load('frames.json')
const fps = (a: number[]): Fps => ({ num: a[0], den: a[1] })

for (const m of maps) {
  test(`fixture ${m.name}: bbt <-> samples`, () => {
    const tm = new TempoMap(m.map, m.sr)
    for (const c of m.cases) {
      const b = { bar: c.bbt[0], beat: c.bbt[1], tick: c.bbt[2], subTick: 0 }
      assert.ok(Math.abs(tm.bbtToSamples(b) - c.sample) <= c.tol, `${c.bbt} -> ${tm.bbtToSamples(b)} != ${c.sample}`)
      const back = tm.samplesToBbt(c.sample)
      if (c.tol === 0) assert.deepEqual([back.bar, back.beat, back.tick], c.bbt)
    }
  })
  test(`fixture ${m.name}: round trip every ${m.roundTripStep}th sample, monotonic`, () => {
    const tm = new TempoMap(m.map, m.sr)
    let prev = -1
    for (let s = 0; s <= m.roundTripSeconds * m.sr; s += m.roundTripStep) {
      const t = tm.samplesToTicks(s)
      assert.ok(t > prev || s === 0, 'ticks monotonic')
      prev = t
      const back = tm.bbtToSamples(tm.samplesToBbt(s))
      assert.ok(Math.abs(back - s) <= m.roundTripTol, `sample ${s} -> ${back}`)
    }
  })
}

test('timecode fixtures', () => {
  for (const c of frames.timecode) assert.equal(framesToTimecode(c.frame, fps(c.fps), c.df), c.tc)
})

test('frame <-> sample fixtures and identity', () => {
  for (const c of frames.samples) {
    assert.equal(framesToSamples(c.frame, c.sr, fps(c.fps)), c.sample)
    assert.equal(samplesToFrames(c.sample, c.sr, fps(c.fps)), c.frame)
  }
  const f = { num: 30000, den: 1001 }
  for (let fr = 0; fr < 5000; fr += 7) assert.equal(samplesToFrames(framesToSamples(fr, 48000, f), 48000, f), fr)
  assert.equal(samplesToFrames(1601, 48000, f), 0)
})

test('29.97 drop-frame has no drift over 1 hour of wall clock', () => {
  const f = { num: 30000, den: 1001 }
  const frame = samplesToFrames(3600 * 48000, 48000, f)
  assert.equal(frame, 107892)
  assert.equal(framesToTimecode(frame, f, true), '01:00:00;00') // drop-frame timecode tracks the wall clock
})

test('drop-frame rejected for non-NTSC rates', () => {
  assert.throws(() => framesToTimecode(10, { num: 25, den: 1 }, true), TimebaseError)
})

test('tempo edit: absolute anchor keeps samples, musical anchor keeps bars', () => {
  const sig = [{ bar: 1, num: 4, den: 4 }]
  const a = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig }, 48000)
  const b = new TempoMap({ tempo: [{ tick: 0, bpm: 90 }], sig }, 48000)
  for (const s of [0, 12345, 96000, 1_000_003]) {
    assert.equal(locateAfterTempoChange(a, b, s, 'absolute').sample, s)
    const mus = locateAfterTempoChange(a, b, s, 'musical')
    assert.ok(Math.abs(b.samplesToTicks(mus.sample) - a.samplesToTicks(s)) < 0.01)
    assert.deepEqual(b.samplesToBbt(mus.sample).bar, a.samplesToBbt(s).bar)
  }
  assert.equal(locateAfterTempoChange(a, b, 96000, 'musical').sample, 128000) // bar 2 at 90 bpm
  assert.notEqual(b.samplesToBbt(96000).bar, 2) // absolute: bar position moved
})

test('tempo edits never move video frame times', () => {
  const f = { num: 24000, den: 1001 }
  const before = [0, 1, 100, 5000].map(fr => framesToSamples(fr, 48000, f))
  new TempoMap({ tempo: [{ tick: 0, bpm: 77 }], sig: [{ bar: 1, num: 7, den: 8 }] }, 48000)
  assert.deepEqual([0, 1, 100, 5000].map(fr => framesToSamples(fr, 48000, f)), before)
})

test('sync model maps music samples and video frames with an offset', () => {
  const f = { num: 25, den: 1 }
  const sync = { ...defaultSync(), videoOffsetSamples: 48000 }
  assert.equal(videoFrameToMusicSample(0, sync, 48000, f), 48000)
  assert.equal(musicSampleToVideoFrame(48000 + 1920 * 5, sync, 48000, f), 5)
  assert.equal(musicSampleToVideoFrame(100, sync, 48000, f), 0)
})

// ---- ARCH-1: video conversions (frames <-> samples <-> seconds <-> timecode) ----
const secs = load('seconds.json')

test('seconds -> frames: floor/round/ceil fixtures; exact boundaries survive float noise', () => {
  for (const [s, n, d, fl, ro, ce] of secs.secondsToFrames as number[][]) {
    const f = { num: n, den: d }
    assert.equal(secondsToFrames(s, f, 'floor'), fl, `floor ${s}@${n}/${d}`)
    assert.equal(secondsToFrames(s, f, 'round'), ro, `round ${s}@${n}/${d}`)
    assert.equal(secondsToFrames(s, f, 'ceil'), ce, `ceil ${s}@${n}/${d}`)
  }
  for (const f of Object.values(FPS)) {
    for (const n of [0, 1, 2, 29, 30, 1001, 54321, 107892, 1_000_000]) {
      for (const mode of ['floor', 'round', 'ceil'] as const) assert.equal(secondsToFrames(framesToSeconds(n, f), f, mode), n, `${n} ${mode} ${f.num}/${f.den}`)
    }
  }
})

test('seconds -> samples fixtures; frames -> seconds', () => {
  for (const [s, sr, n] of secs.secondsToSamples as number[][]) assert.equal(secondsToSamples(s, sr), n)
  assert.equal(framesToSeconds(24, { num: 24, den: 1 }), 1)
  assert.ok(Math.abs(framesToSeconds(1, FPS['29.97']) - 1001 / 30000) < 1e-12)
})

test('timecode parse fixtures and round trip with framesToTimecode', () => {
  for (const [tc, n, d, df, fr] of secs.timecode as Array<[string, number, number, boolean, number]>) {
    assert.equal(timecodeToFrames(tc, { num: n, den: d }, df), fr, tc)
    assert.equal(framesToTimecode(fr, { num: n, den: d }, df), tc, `back ${tc}`)
  }
  for (const df of [false, true]) for (let fr = 0; fr < 200000; fr += 37) assert.equal(timecodeToFrames(framesToTimecode(fr, FPS['29.97'], df), FPS['29.97'], df), fr)
  for (let fr = 0; fr < 40000; fr += 11) assert.equal(timecodeToFrames(framesToTimecode(fr, FPS['59.94'], true), FPS['59.94'], true), fr)
})

test('timecode parse rejects nonsense and non-existent drop-frame labels', () => {
  const f = FPS['29.97']
  for (const bad of ['', '1:00:00:00', '00:00:00:30', '00:60:00:00', '00:00:60:00', 'aa:bb:cc:dd', '00:00:00;00 ']) assert.throws(() => timecodeToFrames(bad, f), TimebaseError, bad)
  assert.throws(() => timecodeToFrames('00:01:00;00', f, true), TimebaseError, 'frames 0 and 1 do not exist at minute 1')
  assert.throws(() => timecodeToFrames('00:01:00;01', f, true), TimebaseError)
  assert.equal(timecodeToFrames('00:10:00;00', f, true), 17982, 'but they do at minute 10')
  assert.throws(() => timecodeToFrames('00:00:00;00', f, false), TimebaseError, 'separator must match mode')
  assert.throws(() => timecodeToFrames('00:00:00:00', f, true), TimebaseError)
  assert.throws(() => timecodeToFrames('00:00:00;00', FPS['25'], true), TimebaseError)
})

test('frame spans tile the sample line with no gap or overlap (fractional ratios)', () => {
  for (const [sr, f] of [[48000, FPS['29.97']], [44100, FPS['23.976']], [96000, FPS['59.94']], [48000, FPS['25']]] as const) {
    let prevEnd = 0
    for (let fr = 0; fr < 2000; fr++) {
      const { start, end } = frameSpanSamples(fr, sr, f)
      assert.equal(start, prevEnd)
      assert.ok(end > start)
      assert.ok(end - start <= Math.ceil((sr * f.den) / f.num))
      assert.equal(samplesToFrames(start, sr, f), fr)
      assert.equal(samplesToFrames(end - 1, sr, f), fr)
      prevEnd = end
    }
  }
  assert.equal(samplesToTimecode(48000 * 3600, 48000, FPS['29.97'], true), '01:00:00;00')
})

test('quantize', () => {
  const tm = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)
  assert.equal(tm.quantize(24100, 480), 24000)
  assert.equal(tm.quantize(23000, 480), 24000)
  assert.equal(tm.quantize(50000, 'bar'), 96000)
  assert.equal(tm.quantize(40000, 'bar'), 0)
})

test('invalid maps are rejected and capped', () => {
  const sig = [{ bar: 1, num: 4, den: 4 }]
  const bad = (t: unknown[]) => assert.throws(() => new TempoMap({ tempo: t as never, sig }, 48000), TimebaseError)
  bad([{ tick: 0, bpm: NaN }])
  bad([{ tick: 0, bpm: Infinity }])
  bad([{ tick: 0, bpm: 0 }])
  bad([{ tick: 0, bpm: -5 }])
  bad([{ tick: 10, bpm: 120 }])
  bad([{ tick: 0, bpm: 120 }, { tick: 0, bpm: 100 }])
  bad([{ tick: 0, bpm: 120, ramp: true }])
  bad(Array.from({ length: MAX_TEMPO_EVENTS + 1 }, (_, i) => ({ tick: i, bpm: 120 })))
  assert.throws(() => new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 3 }] }, 48000), TimebaseError)
  assert.throws(() => new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig }, 12345), TimebaseError)
  assert.throws(() => samplesToFrames(10, 48000, { num: 30, den: 0 }), TimebaseError)
  const tm = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig }, 48000)
  assert.throws(() => tm.ticksToSamples(-1), TimebaseError)
  assert.throws(() => tm.bbtToTicks({ bar: 1, beat: 5, tick: 0, subTick: 0 }), TimebaseError)
})
