import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cleanLabStats,
  labStatsFromRgba8,
  matchAdjustmentsFromLab,
  matchGradeFromFrames,
  matchGradeFromLab,
  meanLabDistance,
  type LabChannelStats,
  type MatchFrame
} from '../src/shared/colour/colourMatch'
import { applyFullGradeRgb01, identityGrade, isIdentityAdjustments } from '../src/shared/colour/gradeSpec'
import { gradeOf, setClipGrade } from '../src/shared/colour/clipGrade'
import { allRefs } from '../src/shared/montage/edit'
import { generateArrangement } from '../src/shared/montage/generate'
import { opByName } from '../src/shared/oplayer/defs'
import { applyProjectBatch } from '../src/shared/oplayer/plan'
import { normalizePanels } from '../src/shared/project'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import { produce } from 'immer'

function solidFrame(w: number, h: number, r: number, g: number, b: number): MatchFrame {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const o = i * 4
    data[o] = r
    data[o + 1] = g
    data[o + 2] = b
    data[o + 3] = 255
  }
  return { width: w, height: h, data }
}

function warmCoolPair(): { cool: MatchFrame; warm: MatchFrame } {
  // Cool blue-ish vs warm amber-ish, same mid luma roughly
  return { cool: solidFrame(32, 32, 90, 110, 180), warm: solidFrame(32, 32, 200, 140, 70) }
}

test('labStatsFromRgba8 returns finite means for a solid colour', () => {
  const s = labStatsFromRgba8(solidFrame(8, 8, 128, 64, 32), 1)
  assert.ok(s.n >= 1)
  assert.ok(Number.isFinite(s.L) && s.L > 0 && s.L < 100)
  assert.ok(Number.isFinite(s.a) && Number.isFinite(s.b))
  assert.equal(s.Lstd, 0)
})

test('strength 0 yields identity adjustments', () => {
  const { cool, warm } = warmCoolPair()
  const src = labStatsFromRgba8(cool, 1)
  const ref = labStatsFromRgba8(warm, 1)
  const adj = matchAdjustmentsFromLab(src, ref, 0)
  assert.ok(isIdentityAdjustments(adj))
})

test('match reduces mean Lab distance vs unmatched', () => {
  const { cool, warm } = warmCoolPair()
  const before = meanLabDistance(cool, warm, null, 2)
  const grade = matchGradeFromFrames(cool, warm, 100)
  const after = meanLabDistance(cool, warm, grade, 2)
  assert.ok(before > 5, `expected noticeable before distance, got ${before}`)
  assert.ok(after < before * 0.85, `match should reduce error: before=${before} after=${after}`)
  assert.ok(!isIdentityAdjustments(grade.adjustments))
})

test('matched grade stays editable GradeSpec (K5 fields)', () => {
  const { cool, warm } = warmCoolPair()
  const g = matchGradeFromFrames(cool, warm, 80)
  assert.equal(g.version, 1)
  assert.ok(typeof g.adjustments.exposure === 'number')
  assert.ok(typeof g.adjustments.temperature === 'number')
  // Applying again through bake path is deterministic
  const [r, gv, b] = applyFullGradeRgb01(0.4, 0.4, 0.5, g)
  assert.ok(r >= 0 && r <= 1 && gv >= 0 && gv <= 1 && b >= 0 && b <= 1)
})

test('match preserves curves/wheels from base', () => {
  const base = identityGrade()
  base.wheels = {
    lift: { r: 0.1, g: 0, b: 0, master: 0 },
    gamma: { r: 0, g: 0, b: 0, master: 0 },
    gain: { r: 0, g: 0, b: 0, master: 0 }
  }
  const src: LabChannelStats = { L: 40, a: -5, b: -10, Lstd: 12, aStd: 4, bStd: 5, n: 100 }
  const ref: LabChannelStats = { L: 55, a: 8, b: 20, Lstd: 14, aStd: 5, bStd: 6, n: 100 }
  const g = matchGradeFromLab(src, ref, 100, base)
  assert.equal(g.wheels?.lift.r, 0.1)
})

test('cleanLabStats rejects garbage and accepts oplayer-shaped args', () => {
  assert.equal(cleanLabStats(null), null)
  assert.equal(cleanLabStats({ L: 'x' }), null)
  const s = cleanLabStats({ L: 50, a: 0, b: 0, Lstd: 10, aStd: 2, bStd: 3 })
  assert.ok(s)
  assert.equal(s!.n, 1)
})

test('clip.matchColour op is registered and strength 0 is a no-op', () => {
  const def = opByName('clip.matchColour')
  assert.ok(def, 'clip.matchColour must be in OPS')
  const p = demoProject()
  const ref = allRefs(p.arrangement)[0]!
  const stats = { L: 40, a: -4, b: -8, Lstd: 10, aStd: 3, bStd: 4, n: 50 }
  const refStats = { L: 60, a: 10, b: 18, Lstd: 12, aStd: 4, bStd: 5, n: 50 }
  const zero = produce(p, (d) => applyProjectBatch(d, matchBatch(ref, 0, stats, refStats), emptyCtx))
  assert.ok(isIdentityAdjustments(gradeOf(zero.arrangement.scenes[0]!.panels[0]!.clips[0]!).adjustments))

  const matched = produce(p, (d) => applyProjectBatch(d, matchBatch(ref, 100, stats, refStats), emptyCtx))
  const g = gradeOf(matched.arrangement.scenes[0]!.panels[0]!.clips[0]!)
  assert.ok(!isIdentityAdjustments(g.adjustments), 'strength 100 should write editable adjustments')
})

test('old project without grade stays identity until match', () => {
  const p = demoProject()
  const clip = p.arrangement.scenes[0]!.panels[0]!.clips[0]!
  assert.equal(clip.grade, undefined)
  assert.ok(isIdentityAdjustments(gradeOf(clip).adjustments))
  setClipGrade(
    clip,
    matchGradeFromLab(
      { L: 30, a: 0, b: 0, Lstd: 8, aStd: 1, bStd: 1, n: 10 },
      { L: 50, a: 0, b: 0, Lstd: 10, aStd: 1, bStd: 1, n: 10 },
      100
    )
  )
  assert.ok(clip.grade)
  const saved = gradeOf(clip)
  assert.ok(saved.adjustments.exposure !== 0)
})

const emptyCtx: OpsContext = {
  allowProtected: true,
  mediaItem: () => null,
  lib: () => null,
  folderExists: () => false,
  folderProtected: () => false,
  collection: () => null
}

function matchBatch(
  ref: { scene: string; panel: string; clip: string },
  strength: number,
  source: Record<string, number>,
  reference: Record<string, number>
): Batch {
  return {
    v: 1,
    label: 'Match colour',
    ops: [{ id: '1', op: 'clip.matchColour', args: { refs: [ref], strength, source, reference } }]
  }
}

function demoProject(): Project {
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
  const render = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: 30,
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 1, maxPanels: 1, sceneLength: 8 }
  }
  const r = { media: [video(0), video(1)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
