import assert from 'node:assert/strict'
import { test } from 'node:test'
import { audioEvents, eventKfGain } from '../src/shared/montage/audio'
import { generateArrangement } from '../src/shared/montage/generate'
import { kfExpr, volumeEnvelopeFilter } from '../src/shared/montage/kfExpr'
import { KF_PROPS, sampleKeys, sampleProp, type Keyframe } from '../src/shared/montage/keyframes'
import type { Arrangement, MusicClip, Recipe } from '../src/shared/montage/model'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUDIO_MIX, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const k = (t: number, v: number, e: Keyframe['e'] = { k: 'linear' }): Keyframe => ({ t, v, e })

/** Evaluates the FFmpeg expression (if/lt/min/max and `t`) the way FFmpeg would. */
function evalExpr(expr: string, t: number): number {
  const js = expr.replace(/\bif\(/g, 'iff(')
  return new Function(
    't',
    'iff',
    'lt',
    'min',
    'max',
    `return ${js}`
  )(
    t,
    (c: boolean, a: number, b: number) => (c ? a : b),
    (a: number, b: number) => a < b,
    Math.min,
    Math.max
  ) as number
}

const KEYS: Keyframe[] = [
  k(0.5, 0, { k: 'in' }),
  k(1.5, 10, { k: 'out' }),
  k(2.5, -4, { k: 'inOut' }),
  k(3.5, 6, { k: 'hold' }),
  k(4.5, 1, { k: 'bezier', b: [0.25, 0.1, 0.25, 1] }),
  k(6, 8, { k: 'linear' })
]

test('expression equals sampleKeys for every easing (bezier within 0.5% of range)', () => {
  const expr = kfExpr(KEYS)
  let worst = 0
  for (let t = -0.5; t <= 7; t += 0.037) {
    const want = sampleKeys(KEYS, t, 0)
    const got = evalExpr(expr, t)
    worst = Math.max(worst, Math.abs(want - got))
  }
  console.log(`# worst expression vs sampleKeys difference: ${worst.toFixed(4)} (value range 14)`)
  assert.ok(worst < 0.05, `worst difference ${worst}`)
  // Exact for the non-bezier segments.
  for (const t of [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4]) assert.ok(Math.abs(sampleKeys(KEYS, t, 0) - evalExpr(expr, t)) < 1e-4, `t=${t}`)
})

test('constant and single-key expressions are plain numbers', () => {
  assert.equal(kfExpr([k(1, 5)]), '5')
  assert.equal(kfExpr([k(0, 2), k(3, 2)]), '2')
  assert.equal(volumeEnvelopeFilter(undefined), '')
  assert.equal(volumeEnvelopeFilter([]), '')
})

test('clamped export expression matches sampleProp (overshoot)', () => {
  const keys = [k(0, 0, { k: 'bezier', b: [0.1, 1.8, 0.2, 1.8] }), k(1, 1)]
  const expr = kfExpr(keys, 't', KF_PROPS.opacity)
  let worst = 0
  for (let t = -0.2; t <= 1.2; t += 0.02) {
    const want = sampleProp({ opacity: keys }, 'opacity', t, 0)
    const got = evalExpr(expr, t)
    worst = Math.max(worst, Math.abs(want - got))
  }
  console.log(`# clamped opacity worst vs sampleProp: ${worst.toFixed(5)}`)
  assert.ok(worst < 0.05, `worst ${worst}`)
  assert.ok(expr.includes('min(max('))
})

test('graph size: 20 keyframes stay one small filter', () => {
  const keys = Array.from({ length: 20 }, (_, i) => k(i * 0.5, (i % 5) * 3 - 6, { k: i % 4 === 3 ? 'bezier' : i % 4 === 1 ? 'inOut' : 'linear', b: [0.3, 0, 0.7, 1] }))
  const f = volumeEnvelopeFilter(keys)
  const plain = volumeEnvelopeFilter(keys.map((x) => ({ ...x, e: { k: 'linear' as const } })))
  console.log(`# 20 keys: ${f.length} chars with easings/bezier, ${plain.length} chars all linear`)
  assert.ok(f.length < 8000)
  assert.ok(plain.length < 1600)
  assert.ok(f.startsWith("volume=volume='pow(10,("))
  assert.ok(f.endsWith(")/20)':eval=frame:precision=float"))
  assert.ok(f.includes('min(max('))
})

function project(audio: { id: string; path: string; name: string; duration: number }[], n = 2): Project {
  const media: MediaItem[] = Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    path: `C:/lib/${i}.mp4`,
    name: `${i}`,
    kind: 'video',
    naturalDuration: 4,
    width: 1920,
    height: 1080,
    durationOverride: null,
    filter: 'inherit',
    panels: [],
    hasAudio: true
  }))
  const r: Recipe = {
    media,
    audio,
    render: { ...DEFAULT_RENDER_SETTINGS, fps: 30, videoUseNatural: true, audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: false } },
    panels: normalizePanels([], 64),
    seed: 3
  }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

test('music and clip volume keys reach the audio events; no keys, no field', () => {
  const p = project([{ id: 't0', path: 'C:/music/0.mp3', name: '0', duration: 10 }])
  const plain = audioEvents(p, p.arrangement)
  assert.ok(plain.length > 0)
  assert.ok(plain.every((e) => e.kfDb === undefined))

  const keys = [k(0, 0), k(2, -12)]
  const music: MusicClip[] = [{ id: 'a', sourceId: 't0', in: 0, duration: 6, kf: { volume: keys } }]
  const withMusic: Arrangement = { ...p.arrangement, music }
  const m = audioEvents(p, withMusic).find((e) => e.channel === 'music')!
  assert.deepEqual(m.kfDb, keys)
  assert.ok(Math.abs(eventKfGain(m, 1) - Math.pow(10, -6 / 20)) < 1e-9)
  assert.equal(eventKfGain({}, 1), 1)

  const scenes = p.arrangement.scenes.map((s, si) =>
    si === 0 ? { ...s, panels: s.panels.map((pp, pi) => (pi === 0 ? { ...pp, clips: pp.clips.map((c, ci) => (ci === 0 ? { ...c, kf: { volume: keys } } : c)) } : pp)) } : s
  )
  const withClip: Arrangement = { ...p.arrangement, scenes }
  const ev = audioEvents(p, withClip).filter((e) => e.channel === 'panel:0')
  assert.deepEqual(ev[0].kfDb, keys)
  assert.equal(ev.slice(1).filter((e) => e.kfDb).length, 0)
})
