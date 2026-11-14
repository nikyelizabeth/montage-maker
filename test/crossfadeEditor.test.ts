import test from 'node:test'
import assert from 'node:assert/strict'
import { commandById } from '../src/shared/commands'
import { LABS_FLAGS } from '../src/shared/flags'
import { clipSourceFadeFields } from '../src/shared/audioGraph'
import { sectionToGraph } from '../src/shared/audioPlayback'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'
import {
  CLICK_FREE_ABS,
  CROSSFADE_EDITOR_LABS_ID,
  DEFAULT_CROSSFADE_SETTINGS,
  auditionCurves,
  clipOverlapSamples,
  clipsAbut,
  crossfadeGains,
  fadeWeight,
  isClickFreeJoin,
  nearestZeroCrossing,
  planCrossfadeCommand,
  planCrossfadeForPair,
  resolveCrossfadePair,
  sanitizeCrossfadeSettings,
  snapToZeroCrossing,
  type CrossfadePairInput
} from '../src/shared/music/crossfadeEditor'

test('CROSSFADE_EDITOR_LABS_ID is stable', () => {
  assert.equal(CROSSFADE_EDITOR_LABS_ID, 'labs.crossfadeEditor')
})

test('labs.crossfadeEditor is listed and defaults off', () => {
  const flag = LABS_FLAGS.find((f) => f.id === CROSSFADE_EDITOR_LABS_ID)
  assert.ok(flag)
  assert.equal(flag!.defaultEnabled, false)
  assert.equal(flag!.risk, 'low')
  const cmd = commandById(CROSSFADE_EDITOR_LABS_ID)
  assert.ok(cmd)
  assert.equal(cmd!.label, 'Crossfade…')
})

test('sanitizeCrossfadeSettings clamps and fills defaults', () => {
  const s = sanitizeCrossfadeSettings({
    shape: 'square' as 'linear',
    lengthSamples: -1,
    zeroCrossRadius: 99_000_000,
    snapToZeroCrossing: true
  })
  assert.equal(s.shape, DEFAULT_CROSSFADE_SETTINGS.shape)
  assert.equal(s.lengthSamples, DEFAULT_CROSSFADE_SETTINGS.lengthSamples)
  assert.equal(s.zeroCrossRadius, 48_000)
  assert.equal(s.snapToZeroCrossing, true)
})

test('fadeWeight matches engine linear and equal-power laws', () => {
  assert.equal(fadeWeight(0, 'linear'), 0)
  assert.equal(fadeWeight(1, 'linear'), 1)
  assert.equal(fadeWeight(0.5, 'linear'), 0.5)
  assert.ok(Math.abs(fadeWeight(0.5, 'equalPower') - Math.sin(Math.PI / 4)) < 1e-12)
  assert.equal(fadeWeight(0, 'equalPower'), 0)
  assert.equal(fadeWeight(1, 'equalPower'), 1)
})

test('crossfadeGains: equal gain sums to 1; equal power squares sum to 1', () => {
  for (const p of [0, 0.25, 0.5, 0.75, 1]) {
    const g = crossfadeGains(p, 'linear')
    assert.ok(Math.abs(g.out + g.inn - 1) < 1e-12, `linear @ ${p}`)
    const e = crossfadeGains(p, 'equalPower')
    assert.ok(Math.abs(e.out * e.out + e.inn * e.inn - 1) < 1e-12, `equalPower @ ${p}`)
  }
})

test('auditionCurves length is window+1', () => {
  const { out, inn } = auditionCurves('equalPower', 4)
  assert.equal(out.length, 5)
  assert.equal(inn.length, 5)
  assert.equal(out[0], 1)
  assert.equal(inn[0], 0)
  assert.equal(out[4], 0)
  assert.equal(inn[4], 1)
})

test('nearestZeroCrossing and snapToZeroCrossing find sign changes', () => {
  // Rising crossing between 4 (−0.01) and 5 (+0.01); quieter-or-earlier → 4.
  const samples = [-0.2, -0.1, -0.05, -0.02, -0.01, 0.01, 0.05, 0.1, 0.2]
  const hit = nearestZeroCrossing(samples, 7, 4)
  assert.equal(hit, 4)
  assert.equal(snapToZeroCrossing(samples, 7, 4), 4)
  assert.ok(Math.abs(samples[hit!]!) <= 0.01)
  assert.equal(snapToZeroCrossing(samples, 7, 1), 7) // out of range → unchanged
})

test('snapToZeroCrossing is click-free at the join', () => {
  const out = new Float64Array(64)
  const inn = new Float64Array(64)
  for (let i = 0; i < 64; i++) {
    out[i] = Math.sin((2 * Math.PI * i) / 16) // period 16 → zeros at 0,8,16,...
    inn[i] = Math.sin((2 * Math.PI * (i + 8)) / 16)
  }
  const cut = 20 // near a zero at 16 / 24
  const snappedOut = snapToZeroCrossing(out, cut, 8)
  const snappedIn = snapToZeroCrossing(inn, 0, 8)
  assert.ok(Math.abs(out[snappedOut]!) <= CLICK_FREE_ABS, `out[${snappedOut}]=${out[snappedOut]}`)
  assert.ok(isClickFreeJoin(out, out, snappedOut, snappedOut))
  assert.ok(Math.abs(inn[snappedIn]!) <= CLICK_FREE_ABS, `in[${snappedIn}]=${inn[snappedIn]}`)
})

test('clipOverlapSamples and clipsAbut', () => {
  assert.equal(clipOverlapSamples({ start: 0, length: 100 }, { start: 80, length: 100 }), 20)
  assert.equal(clipOverlapSamples({ start: 0, length: 100 }, { start: 100, length: 50 }), 0)
  assert.equal(clipsAbut({ start: 0, length: 100 }, { start: 100, length: 50 }), true)
  assert.equal(clipsAbut({ start: 0, length: 100 }, { start: 101, length: 50 }), false)
})

test('planCrossfadeForPair on overlapping clips sets equal-power symmetric fades', () => {
  const pair: CrossfadePairInput = {
    outClip: { id: 'a', start: 0, length: 1000, fadeIn: 0, fadeOut: 0 },
    inClip: { id: 'b', start: 800, length: 1000, fadeIn: 0, fadeOut: 0 }
  }
  const plan = planCrossfadeForPair(pair, {
    shape: 'equalPower',
    symmetry: 'symmetric',
    lengthSamples: 200,
    snapToZeroCrossing: false
  })
  assert.equal(plan.ok, true)
  if (!plan.ok) return
  assert.equal(plan.overlapSamples, 200)
  assert.equal(plan.outFadeOut, 200)
  assert.equal(plan.inFadeIn, 200)
  assert.equal(plan.shape, 'equalPower')
  assert.equal(plan.windowSamples, 200)
})

test('planCrossfadeForPair clamps to overlap and supports asymmetric', () => {
  const pair: CrossfadePairInput = {
    outClip: { id: 'a', start: 0, length: 500, fadeIn: 10, fadeOut: 0 },
    inClip: { id: 'b', start: 400, length: 500, fadeIn: 0, fadeOut: 20 }
  }
  const plan = planCrossfadeForPair(pair, {
    symmetry: 'asymmetric',
    fadeOutSamples: 5000,
    fadeInSamples: 30,
    snapToZeroCrossing: false
  })
  assert.equal(plan.ok, true)
  if (!plan.ok) return
  assert.equal(plan.outFadeOut, 100) // overlap
  assert.equal(plan.inFadeIn, 30)
  assert.equal(plan.outFadeIn, 10)
  assert.equal(plan.inFadeOut, 20)
})

test('planCrossfadeForPair abutting clips get butt fades; gap fails', () => {
  const abut: CrossfadePairInput = {
    outClip: { id: 'a', start: 0, length: 400, fadeIn: 0, fadeOut: 0 },
    inClip: { id: 'b', start: 400, length: 400, fadeIn: 0, fadeOut: 0 }
  }
  const ok = planCrossfadeForPair(abut, { lengthSamples: 50, snapToZeroCrossing: false })
  assert.equal(ok.ok, true)
  if (!ok.ok) return
  assert.equal(ok.overlapSamples, 0)
  assert.equal(ok.outFadeOut, 50)
  assert.equal(ok.inFadeIn, 50)

  const gap: CrossfadePairInput = {
    outClip: { id: 'a', start: 0, length: 100, fadeIn: 0, fadeOut: 0 },
    inClip: { id: 'b', start: 150, length: 100, fadeIn: 0, fadeOut: 0 }
  }
  const bad = planCrossfadeForPair(gap, { lengthSamples: 20 })
  assert.equal(bad.ok, false)
})

test('planCrossfadeCommand is one undo batch and applyMusicCommand keeps it', () => {
  const base = emptyMusicSection(48000)
  const section = {
    ...base,
    tracks: [
      {
        id: 't1',
        type: 'audio',
        name: 'A',
        gainDb: 0,
        pan: 0,
        mute: false,
        solo: false,
        clips: [
          {
            id: 'c1',
            media: { kind: 'project' as const, id: 'm1' },
            sourceStart: 0,
            length: 1000,
            start: 0,
            anchor: 'absolute' as const,
            gainDb: 0,
            fadeIn: 0,
            fadeOut: 0
          },
          {
            id: 'c2',
            media: { kind: 'project' as const, id: 'm1' },
            sourceStart: 0,
            length: 1000,
            start: 800,
            anchor: 'absolute' as const,
            gainDb: 0,
            fadeIn: 0,
            fadeOut: 0
          }
        ]
      }
    ],
    sources: [{ id: 'm1', ref: 'C:/a.wav', name: 'a', duration: 60, channels: 2, sampleRate: 48000 }]
  }
  const pair = resolveCrossfadePair(section, 'c1', 'c2')
  assert.ok(pair)
  const cmd = planCrossfadeCommand(pair!, {
    shape: 'linear',
    symmetry: 'symmetric',
    lengthSamples: 100,
    snapToZeroCrossing: false
  })
  assert.ok(cmd)
  assert.equal(cmd!.op, 'batch')
  if (cmd!.op !== 'batch') return
  assert.equal(cmd.label, 'Edit crossfade')
  assert.equal(cmd.commands.length, 2)
  const next = applyMusicCommand(section, cmd)
  assert.equal(next.ok, true, !next.ok ? next.reason : '')
  if (!next.ok) return
  const clips = next.section.tracks[0]!.clips ?? []
  const a = clips.find((c) => c.id === 'c1')!
  const b = clips.find((c) => c.id === 'c2')!
  assert.equal(a.fadeOut, 100)
  assert.equal(b.fadeIn, 100)
  assert.equal(a.fadeOutShape, 'linear')
  assert.equal(b.fadeInShape, 'linear')
})

test('planCrossfadeCommand persists equalPower shapes through clip → graph fade fields', () => {
  const base = emptyMusicSection(48000)
  const section = {
    ...base,
    tracks: [
      {
        id: 't1',
        type: 'audio',
        name: 'A',
        gainDb: 0,
        pan: 0,
        mute: false,
        solo: false,
        clips: [
          {
            id: 'c1',
            media: { kind: 'project' as const, id: 'm1' },
            sourceStart: 0,
            length: 1000,
            start: 0,
            anchor: 'absolute' as const,
            gainDb: 0,
            fadeIn: 0,
            fadeOut: 0
          },
          {
            id: 'c2',
            media: { kind: 'project' as const, id: 'm1' },
            sourceStart: 0,
            length: 1000,
            start: 800,
            anchor: 'absolute' as const,
            gainDb: 0,
            fadeIn: 0,
            fadeOut: 0
          }
        ]
      }
    ],
    sources: [{ id: 'm1', ref: 'C:/a.wav', name: 'a', duration: 60, channels: 2, sampleRate: 48000 }]
  }
  const pair = resolveCrossfadePair(section, 'c1', 'c2')
  assert.ok(pair)
  const cmd = planCrossfadeCommand(pair!, {
    shape: 'equalPower',
    symmetry: 'symmetric',
    lengthSamples: 200,
    snapToZeroCrossing: false
  })
  assert.ok(cmd)
  const next = applyMusicCommand(section, cmd!)
  assert.equal(next.ok, true, !next.ok ? next.reason : '')
  if (!next.ok) return
  const clips = next.section.tracks[0]!.clips ?? []
  const a = clips.find((c) => c.id === 'c1')!
  const b = clips.find((c) => c.id === 'c2')!
  assert.equal(a.fadeOut, 200)
  assert.equal(b.fadeIn, 200)
  assert.equal(a.fadeOutShape, 'equalPower')
  assert.equal(b.fadeInShape, 'equalPower')
  // Graph mapping helper (sectionToGraph should spread these onto ClipSource).
  const outSrc = clipSourceFadeFields(a)
  const inSrc = clipSourceFadeFields(b)
  assert.equal(outSrc.fadeOutShape, 'equalPower')
  assert.equal(inSrc.fadeInShape, 'equalPower')
  assert.equal(outSrc.fadeOut, 200)
  assert.equal(inSrc.fadeIn, 200)
})

test('sectionToGraph spreads equalPower edge fade shapes onto ClipSource', () => {
  let section = emptyMusicSection(48000)
  section = {
    ...section,
    tracks: [
      {
        id: 't1',
        name: 'A',
        type: 'audio' as const,
        gainDb: 0,
        pan: 0,
        mute: false,
        solo: false,
        clips: [
          {
            id: 'c1',
            media: { kind: 'project' as const, id: 'm1' },
            sourceStart: 0,
            length: 1000,
            start: 0,
            anchor: 'absolute' as const,
            gainDb: 0,
            fadeIn: 0,
            fadeOut: 0
          },
          {
            id: 'c2',
            media: { kind: 'project' as const, id: 'm1' },
            sourceStart: 0,
            length: 1000,
            start: 800,
            anchor: 'absolute' as const,
            gainDb: 0,
            fadeIn: 0,
            fadeOut: 0
          }
        ]
      }
    ],
    sources: [{ id: 'm1', ref: 'C:/a.wav', name: 'a', duration: 60, channels: 2, sampleRate: 48000 }]
  }
  const pair = resolveCrossfadePair(section, 'c1', 'c2')
  assert.ok(pair)
  const cmd = planCrossfadeCommand(pair!, {
    shape: 'equalPower',
    symmetry: 'symmetric',
    lengthSamples: 200,
    snapToZeroCrossing: false
  })
  assert.ok(cmd)
  const next = applyMusicCommand(section, cmd!)
  assert.equal(next.ok, true, !next.ok ? next.reason : '')
  if (!next.ok) return
  const g = sectionToGraph(next.section, () => 1)
  assert.ok(g.ok, g.ok ? '' : g.error)
  if (!g.ok) return
  const clips = g.value.tracks[0]!.clips ?? []
  const outClip = clips.find((c) => c.id === 'c1')!
  const inClip = clips.find((c) => c.id === 'c2')!
  assert.equal(outClip.source.fadeOutShape, 'equalPower')
  assert.equal(inClip.source.fadeInShape, 'equalPower')
  assert.equal(outClip.source.fadeOut, 200)
  assert.equal(inClip.source.fadeIn, 200)
  assert.equal(outClip.source.fadeInShape, 'linear')
  assert.equal(inClip.source.fadeOutShape, 'linear')
})
