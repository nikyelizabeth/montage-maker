import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  FRAMES_PER_FOOT_35MM_4PERF,
  applyLastMeasurement,
  buildOverlayBurnIn,
  calibratorFlashActive,
  framesToFeetFrames,
  loadPictureOutputPrefs,
  musicMarkersToOverlay,
  offsetFramesToMs,
  offsetMsToFrames,
  offsetMsToSamples,
  offsetSamplesToMs,
  punchesAt,
  recordMeasurement,
  safeAreaBoxes,
  scheduleCalibratorFlash,
  streamersAt,
  validatePictureOutputPrefs
} from '../src/shared/pictureOutputOverlays'
import { FPS, framesToTimecode, samplesToFrames } from '../src/shared/music/timebase'
import { PICTURE_FPS_KEYS, pictureFps } from '../src/shared/pictureOutput'

test('framesToFeetFrames uses 35mm 4-perf (16 frames/foot); unsupported gauges null', () => {
  assert.equal(FRAMES_PER_FOOT_35MM_4PERF, 16)
  assert.equal(framesToFeetFrames(0, '35mm-4perf'), '0000+00')
  assert.equal(framesToFeetFrames(15, '35mm-4perf'), '0000+15')
  assert.equal(framesToFeetFrames(16, '35mm-4perf'), '0001+00')
  assert.equal(framesToFeetFrames(16 * 10 + 3, '35mm-4perf'), '0010+03')
  assert.equal(framesToFeetFrames(100, '16mm'), null)
  assert.equal(framesToFeetFrames(100, '35mm-3perf'), null)
})

test('burn-in TC / BBT / F+F fixtures match timebase at supported rates', () => {
  const sr = 48000
  const tempo = {
    sampleRate: sr,
    tempo: [{ tick: 0, bpm: 120 }],
    sig: [{ bar: 1, num: 4, den: 4 }]
  }
  for (const key of PICTURE_FPS_KEYS) {
    const fps = pictureFps(key)
    const dropFrame = key === '29.97' || key === '59.94'
    const sample = 48000 * 2 // 2 s
    const burn = buildOverlayBurnIn({
      clock: { sample, sampleRate: sr, fps, offsetSamples: 0 },
      dropFrame,
      prefs: {
        timecode: true,
        barsBeats: true,
        feetFrames: true,
        filmGauge: '35mm-4perf',
        safeAction: true,
        safeTitle: true,
        streamers: false,
        punches: false
      },
      tempo
    })
    const frame = samplesToFrames(sample, sr, fps)
    assert.equal(burn.timecode, framesToTimecode(frame, fps, dropFrame), key)
    assert.ok(burn.barsBeats, `bbt ${key}`)
    assert.match(burn.barsBeats!, /^\d+\|\d+\|\d+$/)
    assert.equal(burn.feetFrames, framesToFeetFrames(frame, '35mm-4perf'))
    assert.equal(burn.safe.length, 2)
    assert.equal(burn.flash, false)
  }
  // Spot: 24 fps @ 48 kHz, sample 2000 → frame 1 → TC 00:00:00:01, F+F 0000+01
  const f24 = FPS['24']
  const spot = buildOverlayBurnIn({
    clock: { sample: 2000, sampleRate: sr, fps: f24, offsetSamples: 0 },
    dropFrame: false,
    prefs: {
      timecode: true,
      barsBeats: false,
      feetFrames: true,
      filmGauge: '35mm-4perf',
      safeAction: false,
      safeTitle: false,
      streamers: false,
      punches: false
    }
  })
  assert.equal(spot.timecode, '00:00:00:01')
  assert.equal(spot.feetFrames, '0000+01')
})

test('safe area insets: action 5%, title 10%', () => {
  assert.deepEqual(safeAreaBoxes({ safeAction: true, safeTitle: false }), [{ inset: 0.05, kind: 'action' }])
  assert.deepEqual(safeAreaBoxes({ safeAction: true, safeTitle: true }), [
    { inset: 0.05, kind: 'action' },
    { inset: 0.1, kind: 'title' }
  ])
})

test('marker streamers count down; punches fire at hit', () => {
  const sr = 48000
  const markers = musicMarkersToOverlay([{ id: 'm1', sample: 96000, name: 'Hit' }])
  const lead = 2 * sr
  const mid = streamersAt(96000 - lead / 2, sr, markers)
  assert.equal(mid.length, 1)
  assert.ok(Math.abs(mid[0]!.progress - 0.5) < 0.01)
  assert.equal(streamersAt(96000, sr, markers).length, 0)
  assert.equal(punchesAt(96000, sr, markers).length, 1)
  assert.equal(punchesAt(96000 - sr, sr, markers).length, 0)
})

test('offset ms ↔ samples ↔ frames round-trip', () => {
  const sr = 48000
  const fps = FPS['24']
  assert.equal(offsetMsToSamples(1000, sr), 48000)
  assert.equal(offsetSamplesToMs(48000, sr), 1000)
  // 24 fps: 1 frame = 2000 samples = 41.666… ms
  const oneFrameMs = offsetFramesToMs(1, sr, fps)
  assert.ok(Math.abs(oneFrameMs - (2000 / 48000) * 1000) < 1e-9)
  assert.equal(offsetMsToFrames(oneFrameMs, sr, fps), 1)
  // Negative offset
  assert.equal(offsetMsToSamples(-500, sr), -24000)
  assert.ok(Math.abs(offsetFramesToMs(-2, sr, fps) + 2 * oneFrameMs) < 1e-9)
})

test('prefs validate / load / apply-last-measurement', () => {
  assert.equal(validatePictureOutputPrefs(null), null)
  const ok = validatePictureOutputPrefs({
    offsetMs: 40,
    overlays: {
      timecode: true,
      barsBeats: true,
      feetFrames: false,
      filmGauge: '35mm-4perf',
      safeAction: true,
      safeTitle: false,
      streamers: true,
      punches: true
    },
    lastMeasurementMs: { '1': 42 }
  })
  assert.ok(ok)
  assert.equal(ok!.offsetMs, 40)
  const loaded = loadPictureOutputPrefs({ offsetMs: 99999 })
  assert.equal(loaded.settings.offsetMs, 0)
  assert.ok(loaded.notice)
  const withMeas = recordMeasurement(ok!, 2, 55)
  assert.equal(withMeas.lastMeasurementMs['2'], 55)
  const applied = applyLastMeasurement(withMeas, 2)
  assert.equal(applied.offsetMs, 55)
  assert.equal(applyLastMeasurement(withMeas, 99).offsetMs, 40)
})

test('calibrator schedules flash at known sample; active for that frame only', () => {
  const sr = 48000
  const fps = FPS['24']
  const sched = scheduleCalibratorFlash(0, sr, 0)
  assert.equal(sched.flashSample, 48000)
  assert.equal(sched.repeatSamples, 0)
  assert.equal(calibratorFlashActive(48000, sr, fps, sched), true)
  assert.equal(calibratorFlashActive(48000 + 2000, sr, fps, sched), false)
  assert.equal(calibratorFlashActive(0, sr, fps, null), false)
  const burn = buildOverlayBurnIn({
    clock: { sample: 48000, sampleRate: sr, fps, offsetSamples: 0 },
    dropFrame: false,
    prefs: {
      timecode: false,
      barsBeats: false,
      feetFrames: false,
      filmGauge: '35mm-4perf',
      safeAction: false,
      safeTitle: false,
      streamers: false,
      punches: false
    },
    calibrator: sched
  })
  assert.equal(burn.flash, true)
})
