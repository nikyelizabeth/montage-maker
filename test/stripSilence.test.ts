import test from 'node:test'
import assert from 'node:assert/strict'
import { LABS_FLAGS } from '../src/shared/flags'
import { commandById } from '../src/shared/commands'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'
import {
  DEFAULT_STRIP_SETTINGS,
  STRIP_SILENCE_LABS_ID,
  applyPadAndMerge,
  detectSilentRanges,
  peakMagnitudes,
  planStripSilenceCommand,
  planStripSilenceForClip,
  previewStripSilence,
  sanitizeStripSettings,
  soundingRangesFromSilence,
  thresholdDbToLinear,
  type ClipPeaksInput
} from '../src/shared/music/stripSilence'

const BF = 256

/** Build int16 peaks: each entry is linear 0..1 peak for that block (all four channels same abs). */
function peaksFromLevels(levels: number[]): Int16Array {
  const out = new Int16Array(levels.length * 4)
  for (let i = 0; i < levels.length; i++) {
    const v = Math.max(0, Math.min(1, levels[i]!))
    const s = Math.round(v * 32767)
    const o = i * 4
    out[o] = -s
    out[o + 1] = s
    out[o + 2] = -s
    out[o + 3] = s
  }
  return out
}

test('STRIP_SILENCE_LABS_ID is stable', () => {
  assert.equal(STRIP_SILENCE_LABS_ID, 'labs.stripSilence')
})

test('labs.stripSilence is listed and defaults off', () => {
  const flag = LABS_FLAGS.find((f) => f.id === STRIP_SILENCE_LABS_ID)
  assert.ok(flag)
  assert.equal(flag!.defaultEnabled, false)
  assert.equal(flag!.risk, 'low')
  const cmd = commandById(STRIP_SILENCE_LABS_ID)
  assert.ok(cmd)
  assert.equal(cmd!.label, 'Strip silence…')
})

test('thresholdDbToLinear matches −40 dBFS', () => {
  const lin = thresholdDbToLinear(-40)
  assert.ok(Math.abs(lin - 0.01) < 1e-6)
})

test('sanitizeStripSettings clamps and fills defaults', () => {
  const s = sanitizeStripSettings({ thresholdDb: -200, minSilenceSamples: -1, fadeSamples: 12.5 })
  assert.equal(s.thresholdDb, -96)
  assert.equal(s.minSilenceSamples, DEFAULT_STRIP_SETTINGS.minSilenceSamples)
  assert.equal(s.fadeSamples, DEFAULT_STRIP_SETTINGS.fadeSamples)
})

test('peakMagnitudes reads int16×4 blocks', () => {
  const peaks = peaksFromLevels([0, 0.5, 1])
  const mag = peakMagnitudes(peaks, BF)
  assert.equal(mag.length, 3)
  assert.equal(mag[0], 0)
  assert.ok(Math.abs(mag[1]! - 0.5) < 1e-4)
  assert.ok(Math.abs(mag[2]! - 1) < 1e-4)
})

test('detectSilentRanges keeps only long enough runs', () => {
  // 8 blocks: loud, silent×4, loud, silent×2 — min silence = 3 blocks
  const mag = [0.5, 0, 0, 0, 0, 0.5, 0, 0]
  const silent = detectSilentRanges(mag, BF, 8 * BF, 0.1, 3 * BF)
  assert.equal(silent.length, 1)
  assert.equal(silent[0]!.start, BF)
  assert.equal(silent[0]!.end, 5 * BF)
})

test('soundingRangesFromSilence inverts and pads merge', () => {
  const silent = [{ start: 100, end: 200 }]
  const sound = soundingRangesFromSilence(silent, 300)
  assert.deepEqual(sound, [
    { start: 0, end: 100 },
    { start: 200, end: 300 }
  ])
  const padded = applyPadAndMerge(sound, 300, 20, 20)
  assert.deepEqual(padded, [
    { start: 0, end: 120 },
    { start: 180, end: 300 }
  ])
})

test('planStripSilenceForClip splits around middle silence', () => {
  // 10 blocks: sound ×3, silence ×4, sound ×3
  const levels = [0.8, 0.8, 0.8, 0, 0, 0, 0, 0.8, 0.8, 0.8]
  const peaks = peaksFromLevels(levels)
  const length = levels.length * BF
  const plan = planStripSilenceForClip(length, peaks, BF, {
    thresholdDb: -40,
    minSilenceSamples: 2 * BF,
    prePadSamples: 0,
    postPadSamples: 0,
    fadeSamples: 0
  })
  assert.equal(plan.ok, true)
  if (!plan.ok) return
  assert.equal(plan.regions.length, 2)
  assert.equal(plan.regions[0]!.offset, 0)
  assert.equal(plan.regions[0]!.length, 3 * BF)
  assert.equal(plan.regions[1]!.offset, 7 * BF)
  assert.equal(plan.regions[1]!.length, 3 * BF)
  assert.equal(plan.removedSamples, 4 * BF)
})

test('planStripSilenceForClip keeps whole clip when no long silence', () => {
  const levels = [0.5, 0.4, 0.6, 0.5]
  const peaks = peaksFromLevels(levels)
  const length = levels.length * BF
  const plan = planStripSilenceForClip(length, peaks, BF, {
    thresholdDb: -40,
    minSilenceSamples: 10 * BF,
    prePadSamples: 0,
    postPadSamples: 0,
    fadeSamples: 10
  })
  assert.equal(plan.ok, true)
  if (!plan.ok) return
  assert.equal(plan.regions.length, 1)
  assert.equal(plan.regions[0]!.offset, 0)
  assert.equal(plan.regions[0]!.length, length)
  assert.equal(plan.removedSamples, 0)
  assert.equal(plan.regions[0]!.fadeIn, 10)
  assert.equal(plan.regions[0]!.fadeOut, 10)
})

test('planStripSilenceForClip uses analysis RMS when peaks empty', () => {
  const hop = 512
  // rms: loud, silent, silent, loud (dBFS)
  const rms = [-6, -80, -80, -6]
  const length = rms.length * hop
  const plan = planStripSilenceForClip(length, new Int16Array(0), 0, {
    thresholdDb: -40,
    minSilenceSamples: hop,
    prePadSamples: 0,
    postPadSamples: 0,
    fadeSamples: 0
  }, { rms, hopSize: hop })
  assert.equal(plan.ok, true)
  if (!plan.ok) return
  assert.equal(plan.regions.length, 2)
  assert.equal(plan.removedSamples, 2 * hop)
})

test('previewStripSilence reports per-clip rows', () => {
  const levels = [0.8, 0, 0, 0.8]
  const input: ClipPeaksInput = {
    clip: {
      id: 'c1',
      media: { kind: 'project', id: 'm1' },
      sourceStart: 0,
      length: levels.length * BF,
      start: 1000,
      anchor: 'absolute',
      gainDb: 0,
      fadeIn: 0,
      fadeOut: 0
    },
    trackId: 't1',
    peaks: peaksFromLevels(levels),
    blockFrames: BF
  }
  const rows = previewStripSilence([input], {
    thresholdDb: -40,
    minSilenceSamples: BF,
    prePadSamples: 0,
    postPadSamples: 0,
    fadeSamples: 0
  })
  assert.equal(rows.length, 1)
  assert.equal(rows[0]!.regionCount, 2)
  assert.equal(rows[0]!.removedSamples, 2 * BF)
})

test('planStripSilenceCommand is one undo batch and applyMusicCommand accepts it', () => {
  const levels = [0.9, 0.9, 0, 0, 0, 0.9, 0.9]
  const length = levels.length * BF
  const input: ClipPeaksInput = {
    clip: {
      id: 'clip-a',
      media: { kind: 'project', id: 'media-a' },
      sourceStart: 100,
      length,
      start: 5000,
      anchor: 'absolute',
      gainDb: -3,
      fadeIn: 0,
      fadeOut: 0
    },
    trackId: 'tr1',
    peaks: peaksFromLevels(levels),
    blockFrames: BF
  }
  let n = 0
  const cmd = planStripSilenceCommand(
    [input],
    { thresholdDb: -40, minSilenceSamples: BF, prePadSamples: 0, postPadSamples: 0, fadeSamples: 0 },
    () => `new-${++n}`
  )
  assert.ok(cmd)
  assert.equal(cmd!.op, 'batch')
  if (cmd!.op !== 'batch') return
  assert.equal(cmd.label, 'Strip silence')
  assert.equal(cmd.commands[0]!.op, 'removeClip')

  const base = emptyMusicSection(48000)
  const section = {
    ...base,
    tracks: [
      {
        id: 'tr1',
        type: 'audio',
        name: 'A',
        gainDb: 0,
        pan: 0,
        mute: false,
        solo: false,
        clips: [
          {
            id: 'clip-a',
            media: { kind: 'project' as const, id: 'media-a' },
            sourceStart: 100,
            length,
            start: 5000,
            anchor: 'absolute' as const,
            gainDb: -3,
            fadeIn: 0,
            fadeOut: 0
          }
        ]
      }
    ],
    sources: [
      { id: 'media-a', ref: 'C:/a.wav', name: 'a', duration: 60, channels: 2, sampleRate: 48000 }
    ]
  }
  const result = applyMusicCommand(section, cmd)
  assert.equal(result.ok, true, !result.ok ? result.reason : '')
  if (!result.ok) return
  const clips = result.section.tracks[0]!.clips ?? []
  assert.equal(clips.length, 2)
  assert.equal(clips[0]!.start, 5000)
  assert.equal(clips[0]!.sourceStart, 100)
  assert.equal(clips[0]!.length, 2 * BF)
  assert.equal(clips[1]!.start, 5000 + 5 * BF)
  assert.equal(clips[1]!.sourceStart, 100 + 5 * BF)
  assert.equal(clips[1]!.length, 2 * BF)
})

test('planStripSilenceCommand returns null when nothing changes', () => {
  const levels = [0.5, 0.5, 0.5]
  const input: ClipPeaksInput = {
    clip: {
      id: 'c',
      media: { kind: 'project', id: 'm' },
      sourceStart: 0,
      length: levels.length * BF,
      start: 0,
      anchor: 'absolute',
      gainDb: 0,
      fadeIn: 0,
      fadeOut: 0
    },
    trackId: 't',
    peaks: peaksFromLevels(levels),
    blockFrames: BF
  }
  const cmd = planStripSilenceCommand(
    [input],
    { thresholdDb: -40, minSilenceSamples: 100 * BF, prePadSamples: 0, postPadSamples: 0, fadeSamples: 0 },
    () => 'x'
  )
  assert.equal(cmd, null)
})
