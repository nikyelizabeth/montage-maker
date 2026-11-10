/**
 * FC3: TIME-ANCHORING property tests — round-trips within documented ε; tempo moves beat-only.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FPS,
  TIME_ROUND_TRIP,
  TempoMap,
  anchorModeToKind,
  captureAnchor,
  framesToSamples,
  kindToAnchorMode,
  locateAfterTempoChange,
  resolveAnchorToSample,
  resolveAnchorToSeconds,
  samplesToFrames,
  secondsToSamples,
  type Fps,
} from '../src/shared/music/timebase'
import {
  relocateVideoClipAfterTempoChange,
  setVideoClipAnchor,
  videoTimeAnchorOf,
} from '../src/shared/music/videoAnchors'
import type { ClipInstance } from '../src/shared/montage/model'

const SR = 48000
const sig = [{ bar: 1, num: 4, den: 4 }]
const fps25: Fps = FPS['25']

function clipAt(start: number): ClipInstance {
  return { id: 'c1', sourceId: 'm1', start, duration: 2, hold: 0, filter: 'none' }
}

test('AnchorMode maps to TimeAnchorKind (musical≡beat, absolute≡absolute)', () => {
  assert.equal(anchorModeToKind('musical'), 'beat')
  assert.equal(anchorModeToKind('absolute'), 'absolute')
  assert.equal(kindToAnchorMode('beat'), 'musical')
  assert.equal(kindToAnchorMode('absolute'), 'absolute')
  assert.equal(kindToAnchorMode('frame'), null)
  assert.equal(kindToAnchorMode('sample'), null)
})

test('property: beat/frame/sample/absolute capture → resolve round-trips within ε', () => {
  const tempo = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig }, SR)
  const samples = [0, 1, 480, 24000, 96000, 48000 * 12 + 17]
  for (const sample of samples) {
    for (const kind of ['beat', 'frame', 'sample', 'absolute'] as const) {
      const a = captureAnchor(kind, sample, tempo, fps25)
      const back = resolveAnchorToSample(a, tempo, fps25)
      if (kind === 'sample') assert.equal(back, sample)
      else if (kind === 'frame') {
        assert.equal(samplesToFrames(back, SR, fps25), samplesToFrames(sample, SR, fps25))
        assert.equal(Math.abs(back - framesToSamples(samplesToFrames(sample, SR, fps25), SR, fps25)) <= TIME_ROUND_TRIP.frameIdentity, true)
      } else if (kind === 'beat') {
        assert.ok(Math.abs(back - sample) <= TIME_ROUND_TRIP.sampleStep, `beat ${sample} -> ${back}`)
      } else {
        assert.equal(back, secondsToSamples(sample / SR, SR))
        assert.ok(Math.abs(resolveAnchorToSeconds(a, tempo, fps25) - sample / SR) <= TIME_ROUND_TRIP.secondsViaSample(SR) + 1e-12)
      }
    }
  }
})

test('property: ramp tempo samples↔ticks within sampleRamp ε; step within sampleStep', () => {
  const step = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig }, SR)
  const ramp = new TempoMap({ tempo: [{ tick: 0, bpm: 100, ramp: true }, { tick: 480 * 16, bpm: 140 }], sig }, SR)
  for (let s = 0; s < SR * 8; s += 997) {
    assert.ok(Math.abs(step.ticksToSamples(step.samplesToTicks(s)) - s) <= TIME_ROUND_TRIP.sampleStep)
    assert.ok(Math.abs(ramp.ticksToSamples(ramp.samplesToTicks(s)) - s) <= TIME_ROUND_TRIP.sampleRamp)
  }
})

test('tempo change: beat-anchored video start moves; absolute/frame/sample do not', () => {
  const before = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig }, SR)
  const after = new TempoMap({ tempo: [{ tick: 0, bpm: 90 }], sig }, SR)
  const beat = clipAt(2) // 2s at 120 bpm = 1 bar = 96000 samples = tick 960
  setVideoClipAnchor(beat, 'beat', before, fps25)
  assert.equal(videoTimeAnchorOf(beat), 'beat')
  assert.equal(beat.anchorTick, before.samplesToTicks(secondsToSamples(2, SR)))
  const beatStart0 = beat.start

  const abs = clipAt(2)
  const frame = clipAt(2)
  setVideoClipAnchor(frame, 'frame', before, fps25)
  const sample = clipAt(2)
  setVideoClipAnchor(sample, 'sample', before, fps25)
  const absStart = abs.start
  const frameStart = frame.start
  const sampleStart = sample.start

  relocateVideoClipAfterTempoChange(beat, before, after, fps25)
  relocateVideoClipAfterTempoChange(abs, before, after, fps25)
  relocateVideoClipAfterTempoChange(frame, before, after, fps25)
  relocateVideoClipAfterTempoChange(sample, before, after, fps25)

  assert.notEqual(beat.start, beatStart0)
  assert.ok(Math.abs(beat.start - after.ticksToSamples(beat.anchorTick!) / SR) < 1e-9)
  assert.equal(abs.start, absStart)
  assert.equal(frame.start, frameStart)
  assert.equal(sample.start, sampleStart)

  // music locateAfterTempoChange agrees for musical≡beat
  const mus = locateAfterTempoChange(before, after, secondsToSamples(2, SR), 'musical')
  assert.equal(mus.sample, after.ticksToSamples(before.samplesToTicks(secondsToSamples(2, SR))))
})

test('legacy video clip without timeAnchor defaults to absolute and ignores tempo', () => {
  const before = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig }, SR)
  const after = new TempoMap({ tempo: [{ tick: 0, bpm: 60 }], sig }, SR)
  const c = clipAt(3.5)
  assert.equal(videoTimeAnchorOf(c), 'absolute')
  relocateVideoClipAfterTempoChange(c, before, after, fps25)
  assert.equal(c.start, 3.5)
})
