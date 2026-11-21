import assert from 'node:assert/strict'
import { test } from 'node:test'
import { enablePatches, produce } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { sampleProp } from '../src/shared/montage/keyframes'
import { visualAt } from '../src/shared/montage/kfVisual'
import {
  cleanPanelMotionDefaults,
  combinePanelMotion,
  layoutMorphKeys,
  PANEL_MOTION_ZOOM,
  panelMotionKeys,
  staggerDelay
} from '../src/shared/montage/panelMotion'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

enablePatches()

const item = (i: number): MediaItem => ({
  id: `m${i}`,
  path: `C:/lib/${i}.png`,
  name: `${i}`,
  kind: 'image',
  naturalDuration: null,
  width: 1000,
  height: 800,
  durationOverride: 2,
  filter: 'inherit',
  panels: [],
  assetId: `a${i}`
})

function project(panels = 2): Project {
  const render = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: 30,
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: panels, maxPanels: panels, sceneLength: 2 }
  }
  const r = { media: [item(0), item(1), item(2)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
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
const batch = (op: string, args: Record<string, unknown>): Batch => ({ v: 1, label: 'm2', ops: [{ id: 'o0', op, args }] })
const run = (p: Project, b: Batch): Project => {
  const plan = planBatch(p, b, 'user', ctx)
  assert.equal(plan.ok, true, plan.errors.join())
  return produce(p, (d) => applyProjectBatch(d, b, ctx))
}

test('panelMotionKeys: fade enter 0→1, exit 1→0; none and zero duration empty', () => {
  const enter = panelMotionKeys({ preset: 'fade', phase: 'enter', sceneDuration: 2, duration: 0.5, delay: 0 })!
  assert.equal(sampleProp(enter, 'opacity', 0, 1), 0)
  assert.equal(sampleProp(enter, 'opacity', 0.5, 1), 1)
  const exit = panelMotionKeys({ preset: 'fade', phase: 'exit', sceneDuration: 2, duration: 0.5, delay: 0 })!
  assert.equal(sampleProp(exit, 'opacity', 1.5, 1), 1)
  assert.equal(sampleProp(exit, 'opacity', 2, 1), 0)
  assert.equal(panelMotionKeys({ preset: 'none', phase: 'enter', sceneDuration: 2 }), undefined)
  assert.equal(panelMotionKeys({ preset: 'fade', phase: 'enter', sceneDuration: 2, duration: 0 }), undefined)
})

test('slide / zoom / stagger delay; empty and one-panel cases', () => {
  const slide = panelMotionKeys({ preset: 'slideLeft', phase: 'enter', sceneDuration: 2, duration: 0.4 })!
  assert.ok(sampleProp(slide, 'x', 0, 0) < -0.5)
  assert.equal(sampleProp(slide, 'x', 0.4, 0), 0)
  const zoom = panelMotionKeys({ preset: 'zoom', phase: 'enter', sceneDuration: 2, duration: 0.5 })!
  assert.ok(Math.abs(sampleProp(zoom, 'scale', 0, 1) - PANEL_MOTION_ZOOM) < 1e-9)
  assert.equal(sampleProp(zoom, 'scale', 0.5, 1), 1)
  assert.equal(staggerDelay(0, 0.1), 0)
  assert.equal(staggerDelay(2, 0.1), 0.2)
  const late = panelMotionKeys({ preset: 'fade', phase: 'enter', sceneDuration: 0.2, duration: 0.5, delay: 0.15 })
  assert.ok(late)
  assert.ok((late!.opacity![1].t as number) <= 0.2 + 1e-9)
})

test('layoutMorphKeys morphs toward destination; identical rects → undefined', () => {
  const keys = layoutMorphKeys({ x: 0, y: 0, w: 100, h: 100 }, { x: 100, y: 0, w: 200, h: 200 }, { duration: 0.5 })!
  assert.ok(sampleProp(keys, 'scale', 0, 1) < 1)
  assert.equal(sampleProp(keys, 'scale', 0.5, 1), 1)
  assert.equal(layoutMorphKeys({ x: 0, y: 0, w: 50, h: 50 }, { x: 0, y: 0, w: 50, h: 50 }), undefined)
})

test('combinePanelMotion multiplies opacity and scale; clean defaults drop none', () => {
  const a = visualAt(undefined, 0)
  const b = { ...a, opacity: 0.5, scale: 0.5, x: 0.1 }
  const c = combinePanelMotion(a, b)!
  assert.equal(c.opacity, 0.5)
  assert.equal(c.scale, 0.5)
  assert.equal(c.x, 0.1)
  assert.equal(cleanPanelMotionDefaults({ enter: 'none', exit: 'fade' })?.exit, 'fade')
  assert.equal(cleanPanelMotionDefaults({ enter: 'none' }), undefined)
})

test('panelMotion.apply writes staggered fade keys; clear removes; undo via fresh project', () => {
  const p0 = project(2)
  const scene = p0.arrangement.scenes[0]
  const p1 = run(p0, batch('panelMotion.apply', { scene: scene.id, phase: 'enter', preset: 'fade', duration: 0.4, stagger: 0.1 }))
  const panels = p1.arrangement.scenes[0].panels.filter((x) => x.mirrorOf === null)
  assert.ok(panels.length >= 1)
  assert.ok(panels.every((pn) => pn.kf?.opacity?.length === 2))
  const times = panels.map((pn) => pn.kf!.opacity![0].t)
  if (panels.length >= 2) assert.ok(Math.max(...times) - Math.min(...times) >= 0.09)
  const p2 = run(p1, batch('panelMotion.clear', { scene: scene.id }))
  assert.ok(p2.arrangement.scenes[0].panels.every((pn) => !pn.kf?.opacity))
  // Old project without motion: still no keys
  assert.ok(p0.arrangement.scenes[0].panels.every((pn) => !pn.kf))
})

test('setDefaults project/scene; morphLayout refuses bad JSON; apply refuse none', () => {
  const p0 = project(2)
  const scene = p0.arrangement.scenes[0]
  const p1 = run(p0, batch('panelMotion.setDefaults', { scope: 'project', enter: 'fade', duration: 0.3 }))
  assert.equal(p1.panelMotion?.enter, 'fade')
  const p2 = run(p1, batch('panelMotion.setDefaults', { scope: 'scene', scene: scene.id, enter: 'zoom' }))
  assert.equal(p2.arrangement.scenes[0].panelMotion?.enter, 'zoom')
  const bad = planBatch(p0, batch('panelMotion.apply', { scene: scene.id, phase: 'enter', preset: 'none' }), 'user', ctx)
  assert.equal(bad.ok, false)
  const morphBad = planBatch(p0, batch('panelMotion.morphLayout', { scene: scene.id, fromRects: 'not-json' }), 'user', ctx)
  assert.equal(morphBad.ok, false)
  const from = JSON.stringify([
    { x: 0, y: 0, w: 0.4, h: 0.4 },
    { x: 0.5, y: 0, w: 0.4, h: 0.4 }
  ])
  const p3 = run(p0, batch('panelMotion.morphLayout', { scene: scene.id, fromRects: from, duration: 0.5, stagger: 0 }))
  assert.ok(p3.arrangement.scenes[0].panels.some((pn) => pn.kf?.scale?.length === 2 || pn.kf?.x?.length === 2))
})
