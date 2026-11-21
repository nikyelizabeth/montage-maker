import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildShotMatchOps,
  isShotMatchC3Only,
  otherPanelLeadClipRefs,
  otherSceneClipRefs,
  SHOT_MATCH_BATCH_LABEL
} from '../src/shared/colour/shotMatch'
import { matchGradeFromLab, type LabChannelStats } from '../src/shared/colour/colourMatch'
import { gradeOf } from '../src/shared/colour/clipGrade'
import { isIdentityAdjustments } from '../src/shared/colour/gradeSpec'
import { allRefs } from '../src/shared/montage/edit'
import { generateArrangement } from '../src/shared/montage/generate'
import { opByName } from '../src/shared/oplayer/defs'
import { applyProjectBatch } from '../src/shared/oplayer/plan'
import { normalizePanels } from '../src/shared/project'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import { produce } from 'immer'

const emptyCtx: OpsContext = {
  allowProtected: true,
  mediaItem: () => null,
  lib: () => null,
  folderExists: () => false,
  folderProtected: () => false,
  collection: () => null
}

const cool: LabChannelStats = { L: 40, a: -8, b: -14, Lstd: 10, aStd: 3, bStd: 4, n: 50 }
const warm: LabChannelStats = { L: 58, a: 12, b: 22, Lstd: 12, aStd: 4, bStd: 5, n: 50 }

test('otherPanelLeadClipRefs skips reference panel and mirrors', () => {
  const p = multiPanelProject()
  const scene = p.arrangement.scenes[0]!
  const panels = scene.panels.filter((x) => x.mirrorOf === null)
  assert.ok(panels.length >= 2, 'fixture needs ≥2 panels')
  const refPanel = panels[0]!
  const refClip = refPanel.clips[0]!
  const ref = { scene: scene.id, panel: refPanel.id, clip: refClip.id }
  const others = otherPanelLeadClipRefs(p.arrangement, ref)
  assert.ok(others.length >= 1)
  assert.ok(others.every((r) => r.panel !== ref.panel))
  assert.ok(others.every((r) => r.scene === ref.scene))
})

test('otherSceneClipRefs excludes reference panel clips', () => {
  const p = multiPanelProject()
  const scene = p.arrangement.scenes[0]!
  const panels = scene.panels.filter((x) => x.mirrorOf === null)
  const refPanel = panels[0]!
  const ref = { scene: scene.id, panel: refPanel.id, clip: refPanel.clips[0]!.id }
  const others = otherSceneClipRefs(p.arrangement, ref)
  assert.ok(others.every((r) => r.panel !== ref.panel))
})

test('buildShotMatchOps is C3-only and strength 0 is empty', () => {
  const target = { scene: 's', panel: 'p', clip: 'c' }
  assert.deepEqual(buildShotMatchOps([{ target, source: cool, reference: warm }], 0), [])
  const ops = buildShotMatchOps([{ target, source: cool, reference: warm }], 80)
  assert.equal(ops.length, 1)
  assert.ok(isShotMatchC3Only(ops))
  assert.equal(ops[0]!.op, 'clip.matchColour')
  assert.equal(ops[0]!.args.strength, 80)
  assert.equal(ops[0]!.args.refs[0]!.clip, 'c')
})

test('shot-match batch writes editable grades via clip.matchColour (one undo label)', () => {
  assert.ok(opByName('clip.matchColour'), 'C3 op must remain registered')
  const p = multiPanelProject()
  const scene = p.arrangement.scenes[0]!
  const panels = scene.panels.filter((x) => x.mirrorOf === null)
  const refPanel = panels[0]!
  const otherPanel = panels[1]!
  const ref = { scene: scene.id, panel: refPanel.id, clip: refPanel.clips[0]!.id }
  const target = { scene: scene.id, panel: otherPanel.id, clip: otherPanel.clips[0]!.id }
  const ops = buildShotMatchOps([{ target, source: cool, reference: warm }], 100)
  const batch: Batch = { v: 1, label: SHOT_MATCH_BATCH_LABEL, ops }
  const next = produce(p, (d) => applyProjectBatch(d, batch, emptyCtx))
  const g = gradeOf(next.arrangement.scenes[0]!.panels.find((x) => x.id === otherPanel.id)!.clips[0]!)
  assert.ok(!isIdentityAdjustments(g.adjustments))
  // Reference panel unchanged until user matches it
  const refClip = next.arrangement.scenes[0]!.panels.find((x) => x.id === refPanel.id)!.clips[0]!
  assert.equal(refClip.grade, undefined)
  assert.equal(ref.clip, refPanel.clips[0]!.id)
})

test('matchGradeFromLab still powers shot-match (editable GradeSpec, not baked look)', () => {
  const g = matchGradeFromLab(cool, warm, 100)
  assert.equal(g.version, 1)
  assert.ok(typeof g.adjustments.exposure === 'number')
  assert.ok(!isIdentityAdjustments(g.adjustments))
})

test('old multi-panel project stays identity until shot match', () => {
  const p = multiPanelProject()
  for (const r of allRefs(p.arrangement)) {
    const clip = p.arrangement.scenes
      .flatMap((s) => s.panels)
      .flatMap((panel) => panel.clips)
      .find((c) => c.id === r.clip)
    assert.ok(clip)
    assert.equal(clip!.grade, undefined)
    assert.ok(isIdentityAdjustments(gradeOf(clip!).adjustments))
  }
})

function multiPanelProject(): Project {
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
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 8 }
  }
  const r = {
    media: [video(0), video(1), video(2), video(3)],
    audio: [],
    render,
    panels: normalizePanels([], render.layout),
    seed: 11
  }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
