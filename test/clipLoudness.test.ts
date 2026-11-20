/**
 * CE-clip-normalize: measurement gain math, trim re-measure, old projects unchanged,
 * preview==export filter-stage null test.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import {
  applyClipNormalize,
  arrangementUsesClipLoudness,
  clearClipLoudness,
  clipMeasureKey,
  CLIP_LOUDNESS_FEATURE,
  CLIP_OFFLINE_CHAIN,
  clipNormalizeGain,
  clipPostTrimStages,
  DEFAULT_CLIP_GATE,
  ffmpegGateFilter,
  gateThresholdLinear,
  manualClipGain,
  setClipGate
} from '../src/shared/montage/clipLoudness'
import { audioEvents, normalizeGain } from '../src/shared/montage/audio'
import { allRefs, locate, setClipDuration, setClipSpeed, slipClip, trimClipStart } from '../src/shared/montage/edit'
import { generateArrangement } from '../src/shared/montage/generate'
import { KNOWN_FEATURES, withRequires } from '../src/shared/montage/migrate'
import type { ClipInstance } from '../src/shared/montage/model'
import { applyProjectBatch } from '../src/shared/oplayer/plan'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUDIO_MIX, DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'

const video = (i: number): MediaItem =>
  ({
    id: `m${i}`,
    path: `C:/lib/${i}.mp4`,
    name: `${i}`,
    kind: 'video',
    naturalDuration: 30,
    hasAudio: true,
    width: 1920,
    height: 1080,
    durationOverride: null,
    filter: 'inherit',
    panels: [],
    assetId: `a${i}`
  }) as MediaItem

function project(): Project {
  const render = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: 30,
    audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: false },
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 1, maxPanels: 1, sceneLength: 8 }
  }
  const r = { media: [video(0), video(1)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

const ctx: OpsContext = {
  allowProtected: true,
  mediaItem: () => null,
  lib: () => null,
  folderExists: () => false,
  folderProtected: () => false,
  collection: () => null
}
const batch = (...ops: [string, Record<string, unknown>][]): Batch => ({
  v: 1,
  label: 'test',
  ops: ops.map(([op, args], i) => ({ id: `o${i}`, op, args }))
})

test('clipNormalizeGain matches mix-level normalizeGain (determinism)', () => {
  for (const measured of [-28, -16.4, -10, null] as const) {
    for (const target of [-14, -16, -23]) {
      assert.equal(clipNormalizeGain(measured, target), normalizeGain(measured, target))
    }
  }
  assert.equal(clipNormalizeGain(-50, -14), 20)
  assert.equal(clipNormalizeGain(-8, -14), -6)
})

const bare = (partial: Partial<ClipInstance> & Pick<ClipInstance, 'id'>): ClipInstance =>
  ({ sourceId: 'm1', start: 0, duration: 4, hold: 0, filter: 'none', ...partial }) as ClipInstance

test('applyClipNormalize stores measured+target and writes gain; silent clears metadata', () => {
  const c = bare({ id: 'c1', gain: 3 })
  const g = applyClipNormalize(c, -20, -14)
  assert.equal(g, 6)
  assert.equal(c.gain, 6)
  assert.deepEqual(c.loudness, { measured: -20, target: -14 })
  applyClipNormalize(c, null, -14)
  assert.equal(c.loudness, undefined)
  assert.equal(c.gain, undefined)
})

test('trim / duration / slip clear stored loudness (re-measure on next Normalize)', () => {
  const item = video(0)
  const c = bare({ id: 'c1', sourceId: 'm0', in: 1, loudness: { measured: -18, target: -14 }, gain: 4 })
  trimClipStart(c, 0.5, 30, item)
  assert.equal(c.loudness, undefined)

  const c2 = bare({ id: 'c2', sourceId: 'm0', loudness: { measured: -18, target: -14 }, gain: 4 })
  setClipDuration(c2, 2, 30)
  assert.equal(c2.loudness, undefined)

  const c3 = bare({ id: 'c3', sourceId: 'm0', in: 2, loudness: { measured: -18, target: -14 }, gain: 4 })
  slipClip(c3, 0.5, 30, item)
  assert.equal(c3.loudness, undefined)
})

test('old projects: absent loudness/gate leaves requires unchanged', () => {
  const p = project()
  const ref = allRefs(p.arrangement)[0]
  const c = locate(p.arrangement, ref)!.clip
  assert.equal(c.loudness, undefined)
  assert.equal(c.gate, undefined)
  const stamped = withRequires(p)
  assert.ok(!stamped.requires?.includes(CLIP_LOUDNESS_FEATURE))
  assert.ok(KNOWN_FEATURES.includes(CLIP_LOUDNESS_FEATURE))
})

test('gate + loudness stamp requires; ffmpeg gate filter is stable; audioEvents carry gate', () => {
  const p = project()
  const ref = allRefs(p.arrangement)[0]
  const next = produce(p, (d) => {
    const c = locate(d.arrangement, ref)!.clip
    setClipGate(c, DEFAULT_CLIP_GATE)
    applyClipNormalize(c, -22, -16)
  })
  assert.equal(arrangementUsesClipLoudness(next.arrangement), true)
  assert.ok(withRequires(next).requires?.includes(CLIP_LOUDNESS_FEATURE))
  const f = ffmpegGateFilter(DEFAULT_CLIP_GATE)
  assert.match(f, /^agate=threshold=/)
  assert.ok(f.includes(`threshold=${gateThresholdLinear(-40).toFixed(6)}`))
  assert.ok(f.includes('attack=20.000'))
  // H1: FFmpeg 9.0.2 agate has no `hold` option; emitting it broke every gated export.
  assert.ok(!f.includes(':hold='))
  assert.ok(f.includes('ratio=20') && f.includes('range='))
  const events = audioEvents(next, next.arrangement, new Map(next.media.map((m) => [m.id, m])))
  const hit = events.find((e) => e.key.includes(locate(next.arrangement, ref)!.clip.id))
  assert.ok(hit?.gate)
  assert.equal(hit!.gate!.thresholdDb, -40)
})

test('preview==export null test: post-trim stages agree for gated and ungated events', () => {
  const gated = clipPostTrimStages({
    gate: DEFAULT_CLIP_GATE,
    eq: [{ f: 1000 }],
    gain: 1.2,
    kfDb: [{ t: 0, v: 0 }],
    fades: [{ type: 'in', start: 0, length: 0.1 }]
  })
  assert.deepEqual(gated, ['agate', 'eq', 'volume', 'volumeEnvelope', 'afade', 'adelay'])
  const plain = clipPostTrimStages({ gain: 1, fades: [] })
  assert.deepEqual(plain, ['volume', 'adelay'])
  assert.deepEqual(CLIP_OFFLINE_CHAIN.slice(0, 6), ['asetpts', 'aresample', 'aformat', 'atempo', 'atrim', 'agate'])
})

test('clip.normalize and clip.setGate ops write gain/gate; clear removes gate', () => {
  const p = project()
  const ref = allRefs(p.arrangement)[0]
  const normalized = produce(p, (d) =>
    applyProjectBatch(d, batch(['clip.normalize', { refs: [ref], measured: -20, target: -14 }]), ctx)
  )
  const c = locate(normalized.arrangement, ref)!.clip
  assert.equal(c.gain, 6)
  assert.deepEqual(c.loudness, { measured: -20, target: -14 })

  const gated = produce(normalized, (d) =>
    applyProjectBatch(d, batch(['clip.setGate', { refs: [ref], gate: DEFAULT_CLIP_GATE }]), ctx)
  )
  assert.ok(locate(gated.arrangement, ref)!.clip.gate)

  const cleared = produce(gated, (d) => applyProjectBatch(d, batch(['clip.setGate', { refs: [ref], clear: true }]), ctx))
  assert.equal(locate(cleared.arrangement, ref)!.clip.gate, undefined)
})

test('L5c: changing clip speed clears stored loudness (like trim / slip); same speed keeps it', () => {
  const c = bare({ id: 'c1', sourceId: 'm0', loudness: { measured: -18, target: -14 }, gain: 4 })
  setClipSpeed(c, { speed: 1 }, true, 30)
  assert.deepEqual(c.loudness, { measured: -18, target: -14 })
  setClipSpeed(c, { speed: 2 }, true, 30)
  assert.equal(c.loudness, undefined)
  assert.equal(c.gain, 4)
})

test('L5b: manualClipGain tells a hand-set gain from a Normalize gain; measure key tracks the window', () => {
  assert.equal(manualClipGain(bare({ id: 'c1' })), 0)
  assert.equal(manualClipGain(bare({ id: 'c1', gain: 3 })), 3)
  const c = bare({ id: 'c2', gain: 3 })
  applyClipNormalize(c, -20, -14)
  assert.equal(manualClipGain(c), 0)
  c.gain = 2
  assert.equal(manualClipGain(c), 2)
  const k = clipMeasureKey(c)
  assert.equal(clipMeasureKey({ ...c, gain: 9 }), k)
  assert.notEqual(clipMeasureKey({ ...c, in: 1 }), k)
  assert.notEqual(clipMeasureKey({ ...c, speed: 2 }), k)
})

test('clearClipLoudness is a no-op when absent', () => {
  const c = bare({ id: 'c1' })
  clearClipLoudness(c)
  assert.equal(c.loudness, undefined)
})
