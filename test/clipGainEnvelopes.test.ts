import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LABS_FLAGS, labsFlagById } from '../src/shared/flags'
import {
  CLIP_GAIN_CURVES,
  CLIP_GAIN_LANE_LABS_ID,
  bakeClipGainSamples,
  checkEnvelope,
  clipPreInsertGainAt,
  clipSupportsGainEnvelope,
  dbToLinear,
  envelopeForMovedRange,
  envelopeGainAt,
  fadeGainAt,
  isClipGainCurve,
  planSetClipEnvelope,
  planSetClipGain,
  readEnvelope
} from '../src/shared/music/clipGain'
import { applyMusicCommand, emptyMusicSection, type MusicClip, type MusicCommand, type MusicSection } from '../src/shared/music/model'

const clip = (over: Partial<MusicClip> = {}): MusicClip => ({
  id: 'c1',
  media: { kind: 'project', id: 'a1' },
  sourceStart: 0,
  length: 1000,
  start: 0,
  anchor: 'absolute',
  gainDb: 0,
  fadeIn: 0,
  fadeOut: 0,
  ...over
})

const section = (c: MusicClip): MusicSection =>
  ({
    ...emptyMusicSection(),
    tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, clips: [c] }]
  }) as unknown as MusicSection

const apply = (s: MusicSection, cmd: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}

test('Labs id and curve allowlist are stable', () => {
  assert.equal(CLIP_GAIN_LANE_LABS_ID, 'labs.clipGainLane')
  assert.deepEqual([...CLIP_GAIN_CURVES], ['linear'])
  assert.equal(isClipGainCurve('linear'), true)
  assert.equal(isClipGainCurve('bezier'), false)
  const flag = labsFlagById('labs.clipGainLane')
  assert.ok(flag, 'labs.clipGainLane must be in LABS_FLAGS')
  assert.equal(flag.defaultEnabled, false)
  assert.equal(flag.risk, 'low')
  assert.match(flag.description, /dedicated Clip Gain Lane under the selected audio clip/i)
  assert.ok(LABS_FLAGS.some((f) => f.id === 'labs.clipGainLane'))
})

test('pre-insert gain = scalar × envelope × fade (matches RtEngine rule)', () => {
  const c = clip({
    gainDb: 6,
    fadeIn: 100,
    fadeOut: 0,
    gainEnv: [
      { at: 0, db: 0 },
      { at: 1000, db: -6 }
    ]
  })
  // Mid fade-in (k=50): scalar≈2, env≈ mid of 1→0.5, fade=0.5
  const midFade = clipPreInsertGainAt(c, 50)
  const envMid = envelopeGainAt(c.gainEnv!, 50)
  assert.ok(Math.abs(midFade - dbToLinear(6) * envMid * 0.5) < 1e-6)
  // After fade-in, first env point holds then ramps
  assert.ok(Math.abs(clipPreInsertGainAt(c, 100) - dbToLinear(6) * envelopeGainAt(c.gainEnv!, 100) * 1) < 1e-6)
  // No envelope = unity env
  assert.ok(Math.abs(clipPreInsertGainAt(clip({ gainDb: -6 }), 0) - dbToLinear(-6)) < 1e-9)
})

test('fadeGainAt linear and equal-power match engine endpoints', () => {
  assert.equal(fadeGainAt(0, 1000, 100, 0, 'linear'), 0)
  assert.equal(fadeGainAt(50, 1000, 100, 0, 'linear'), 0.5)
  assert.equal(fadeGainAt(100, 1000, 100, 0, 'linear'), 1)
  const ep = fadeGainAt(50, 1000, 100, 0, 'equalPower')
  assert.ok(Math.abs(ep - Math.sin(0.5 * Math.PI / 2)) < 1e-9)
  assert.equal(fadeGainAt(999, 1000, 0, 100, 'linear'), 0)
})

test('offline bake multiplies samples by the same pre-insert gain', () => {
  const c = clip({
    length: 4,
    gainDb: 0,
    fadeIn: 0,
    fadeOut: 0,
    gainEnv: [
      { at: 0, db: 0 },
      { at: 4, db: -6 }
    ]
  })
  const pcm = new Float32Array([1, 1, 1, 1])
  const out = bakeClipGainSamples(pcm, c, 1)
  assert.equal(pcm[0], 1, 'input not mutated')
  for (let i = 0; i < 4; i++) {
    assert.ok(Math.abs(out[i]! - clipPreInsertGainAt(c, i)) < 1e-6)
  }
})

test('envelope moves with the clip: slice re-bases trim window', () => {
  const whole = [
    { at: 0, db: 0 },
    { at: 1000, db: -12 }
  ]
  const kept = envelopeForMovedRange(whole, 250, 750)
  assert.ok(kept)
  assert.equal(checkEnvelope(kept, 500), null)
  assert.ok(Math.abs(envelopeGainAt(kept!, 0) - envelopeGainAt(whole, 250)) < 1e-3)
  assert.ok(Math.abs(envelopeGainAt(kept!, 499) - envelopeGainAt(whole, 749)) < 1e-2)
})

test('planSetClipEnvelope / planSetClipGain are one-undo model commands', () => {
  const s0 = section(clip())
  const s1 = apply(s0, planSetClipEnvelope('c1', [
    { at: 0, db: -6 },
    { at: 1000, db: 0 }
  ]))
  assert.deepEqual((s1.tracks[0]!.clips![0] as MusicClip).gainEnv, [
    { at: 0, db: -6 },
    { at: 1000, db: 0 }
  ])
  const s2 = apply(s1, planSetClipEnvelope('c1', null))
  assert.equal('gainEnv' in (s2.tracks[0]!.clips![0] as MusicClip), false)
  const s3 = apply(s0, planSetClipGain('c1', -3))
  assert.equal((s3.tracks[0]!.clips![0] as MusicClip).gainDb, -3)
})

test('readEnvelope ignores corrupt points; clipSupportsGainEnvelope guards', () => {
  assert.equal(readEnvelope([{ at: 9, db: 0 }, { at: 1, db: 0 }], 100), undefined)
  assert.equal(clipSupportsGainEnvelope(clip()), true)
  assert.equal(clipSupportsGainEnvelope(clip({ length: 0 })), false)
  assert.equal(clipSupportsGainEnvelope(null), false)
})
