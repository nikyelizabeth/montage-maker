import assert from 'node:assert/strict'
import test from 'node:test'
import type { TransportState } from '../src/shared/audioProtocol'
import { beatsToFrames, beatsToSamples, framesToBeats, masterPosition, positionAt, samplesToBeats } from '../src/shared/music/transportContract'
import { FPS, SAMPLE_RATES, TempoMap, defaultSync, framesToSamples, samplesToFrames, type Fps } from '../src/shared/music/timebase'

const flat = (sr: number, bpm = 120) => new TempoMap({ tempo: [{ tick: 0, bpm }], sig: [{ bar: 1, num: 4, den: 4 }] }, sr)
// 120 -> 90 bpm ramp over 8 bars, 90 bpm after, 7/8 from bar 9.
const ramped = (sr: number) =>
  new TempoMap({ tempo: [{ tick: 0, bpm: 120, ramp: true }, { tick: 480 * 32, bpm: 90 }], sig: [{ bar: 1, num: 4, den: 4 }, { bar: 9, num: 7, den: 8 }] }, sr)
const RATES: Fps[] = [FPS['23.976'], FPS['24'], FPS['25'], FPS['29.97'], FPS['30'], FPS['50'], FPS['59.94'], FPS['60']]

const report = (over: Partial<TransportState> = {}): TransportState => ({
  samplePosition: 96000, hostTimeNs: 5_000_000_000, reportTimeNs: 5_000_000_000, outputLatencySamples: 480, inputLatencySamples: 0,
  sampleRate: 48000, playing: true, xruns: 0, seq: 1, clockSource: 'device', master: 'audio', syncState: 'locked', ...over,
})

test('anchor values: 120 bpm at 48 kHz, 25 fps', () => {
  const t = flat(48000)
  assert.equal(beatsToSamples(t, 1), 24000)
  assert.equal(samplesToBeats(t, 48000), 2)
  const p = positionAt(48000, t, defaultSync(), FPS['25'])
  assert.deepEqual({ ...p, bbt: { ...p.bbt } }, { sample: 48000, beats: 2, bbt: { bar: 1, beat: 3, tick: 0, subTick: 0 }, frame: 25, timecode: '00:00:01:00' })
  assert.equal(beatsToFrames(2, t, defaultSync(), FPS['25']), 25)
  assert.equal(framesToBeats(25, t, defaultSync(), FPS['25']), 2)
})

test('beats -> samples -> beats is within half a sample, flat and ramped maps, every rate', () => {
  for (const sr of SAMPLE_RATES) {
    for (const t of [flat(sr, 133), ramped(sr)]) {
      for (let b = 0; b < 400; b += 0.37) {
        const s = beatsToSamples(t, b)
        const back = samplesToBeats(t, s)
        // one sample spans at most (bpm/60)/sr beats; at 133 bpm that is < 2.3/sr
        assert.ok(Math.abs(back - b) <= (0.5 * (133 / 60)) / sr + 1e-9, `sr ${sr} beat ${b}: ${back}`)
      }
    }
  }
})

test('frame -> beats -> frame is the identity (rounding agrees), every rate and fps, with a video offset', () => {
  for (const sr of SAMPLE_RATES) {
    const t = ramped(sr)
    for (const fps of RATES) {
      for (const offset of [0, 12345, -sr]) {
        const sync = { ...defaultSync(), videoOffsetSamples: offset }
        for (let f = Math.ceil((Math.max(0, -offset) * fps.num) / (fps.den * sr)) + 1; f < 20000; f += 997) {
          assert.equal(beatsToFrames(framesToBeats(f, t, sync, fps), t, sync, fps), f, `sr ${sr} fps ${fps.num}/${fps.den} off ${offset} f ${f}`)
        }
      }
    }
  }
})

test('positionAt: frame and bbt are derived from the one sample; count-in clamps to 0', () => {
  const t = ramped(48000)
  const sync = { ...defaultSync(), videoOffsetSamples: 4800 }
  for (let s = 0; s < 48000 * 120; s += 48000 * 7 + 13) {
    const p = positionAt(s, t, sync, FPS['29.97'])
    assert.equal(p.frame, s <= 4800 ? 0 : samplesToFrames(s - 4800, 48000, FPS['29.97']))
    assert.deepEqual(p.bbt, t.samplesToBbt(s))
    assert.equal(p.beats, t.samplesToTicks(s) / 480)
  }
  assert.equal(positionAt(-2000, t, sync, FPS['25']).sample, 0)
})

test('29.97 over 10 hours: exact frame grid, drop-frame timecode, no drift', () => {
  const t = flat(48000)
  const fps = FPS['29.97']
  const tenHoursFrames = 1_078_920 // 10 h of 29.97 DF
  const s = framesToSamples(tenHoursFrames, 48000, fps)
  const p = positionAt(s, t, defaultSync(), fps)
  assert.equal(p.frame, tenHoursFrames)
  assert.equal(p.timecode, '10:00:00;00')
  assert.equal(positionAt(s - 1, t, defaultSync(), fps).frame, tenHoursFrames - 1)
})

test('a tempo change never moves the frame of a master sample', () => {
  const a = flat(48000, 120), b = ramped(48000)
  for (let s = 0; s < 48000 * 60; s += 33331) {
    assert.equal(positionAt(s, a, defaultSync(), FPS['25']).frame, positionAt(s, b, defaultSync(), FPS['25']).frame)
  }
})

test('masterPosition: extrapolates the report by the follower elapsed time, removes output latency; rate must match', () => {
  const t = flat(48000)
  const p = masterPosition(report(), 100, t, defaultSync(), FPS['25'])
  assert.equal(p.sample, 96000 + 4800 - 480)
  assert.equal(masterPosition(report({ playing: false }), 100, t, defaultSync(), FPS['25']).sample, 96000 - 480)
  assert.throws(() => masterPosition(report({ sampleRate: 44100 }), 0, t, defaultSync(), FPS['25']), /rate/)
})
