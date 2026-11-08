import assert from 'node:assert/strict'
import test from 'node:test'
import { TempoMap, defaultSync, framesToSamples, musicSampleToVideoFrame, samplesToFrames, videoFrameToMusicSample } from '../src/shared/music/timebase'

// UX-shared-timeline-visuals-b cp6: Video and Music views read the same sample line, so a tempo change,
// a frame-rate change or a clip move must keep both views (and therefore export) in step.

const SR = 48000
const sig = [{ bar: 1, num: 4, den: 4 }]

test('clip move: moving a video clip by N frames moves its music-line sample by exactly N frame spans', () => {
  for (const f of [{ num: 25, den: 1 }, { num: 30000, den: 1001 }, { num: 24000, den: 1001 }, { num: 60, den: 1 }]) {
    const sync = defaultSync()
    for (const start of [0, 10, 333]) {
      for (const delta of [1, 7, 120]) {
        const a = videoFrameToMusicSample(start, sync, SR, f)
        const b = videoFrameToMusicSample(start + delta, sync, SR, f)
        assert.equal(b - a, framesToSamples(start + delta, SR, f) - framesToSamples(start, SR, f))
        assert.equal(musicSampleToVideoFrame(b, sync, SR, f), start + delta)
      }
    }
  }
})

test('frame-rate change: a position in time lands on the same music sample (within one frame) at any rate', () => {
  const seconds = 12.5
  const target = seconds * SR
  for (const f of [{ num: 24, den: 1 }, { num: 25, den: 1 }, { num: 30000, den: 1001 }, { num: 60, den: 1 }]) {
    const frame = samplesToFrames(target, SR, f)
    const back = videoFrameToMusicSample(frame, defaultSync(), SR, f)
    const oneFrame = (SR * f.den) / f.num
    assert.ok(Math.abs(back - target) <= oneFrame, `${f.num}/${f.den}: ${back} vs ${target}`)
  }
})

test('tempo change: music bar positions move, video frame samples and the sync offset do not', () => {
  const f = { num: 30000, den: 1001 }
  const sync = { ...defaultSync(), videoOffsetSamples: 4800 }
  const frameSamples = [0, 1, 500, 9000].map((fr) => videoFrameToMusicSample(fr, sync, SR, f))
  const slow = new TempoMap({ tempo: [{ tick: 0, bpm: 90 }], sig }, SR)
  const fast = new TempoMap({ tempo: [{ tick: 0, bpm: 140 }], sig }, SR)
  assert.notEqual(slow.samplesToBbt(SR * 10).bar, fast.samplesToBbt(SR * 10).bar)
  assert.deepEqual([0, 1, 500, 9000].map((fr) => videoFrameToMusicSample(fr, sync, SR, f)), frameSamples)
})
