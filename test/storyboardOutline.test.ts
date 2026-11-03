import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement } from '../src/shared/montage/model'
import { insertScene, keepCards } from '../src/shared/montage/scenes'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import {
  OUTLINE_CLIPS_H,
  OUTLINE_HEAD_H,
  OUTLINE_NOTE_H,
  OUTLINE_PANEL_H,
  OUTLINE_SEC_H,
  buildOutline,
  layoutLabel,
  outlineSceneHeight,
  panelKey,
  rowOffsets,
  sceneSummary,
  sectionKey,
  visibleRange
} from '../src/shared/storyboardOutline'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const rename = (id: string, name: string): Batch => ({ v: 1, label: 't', ops: [{ id: 'o0', op: 'scene.rename', args: { id, name } }] })

function project(n = 4, layout = 4): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, layout }
  const r = { media: Array.from({ length: n }, (_, i) => item(i)), audio: [], render, panels: normalizePanels([], render.layout), seed: 1 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

test('outline: names, counts, labels, empty panels, unassigned media', () => {
  const p = project(2, 4)
  const A = p.arrangement as unknown as Arrangement
  const card = insertScene(A, 0, { duration: 3, color: '#000000', template: 'intro', panels: { kind: 'grid', cols: 2, rows: 1 } }, 30)
  const o = buildOutline({ arrangement: A, panels: [{ ...p.panels[0], name: 'Left' }, ...p.panels.slice(1)], media: p.media })
  assert.equal(o.scenes.length, A.scenes.length)
  assert.equal(o.scenes[0].name, 'Intro')
  assert.equal(o.scenes[0].inserted, true)
  assert.equal(o.scenes[0].panelCount, 2)
  assert.equal(o.scenes[0].emptyPanelCount, 2)
  assert.equal(o.scenes[0].layoutLabel, '2 x 1')
  assert.equal(o.scenes[1].name, 'Scene 1')
  const total = o.scenes.reduce((n, s) => n + s.clipCount, 0)
  assert.equal(total, A.scenes.flatMap((s) => s.panels).reduce((n, q) => n + q.clips.length, 0))
  assert.equal(o.scenes[1].panels[0].label, 'Panel 1 - Left')
  assert.equal(o.unassignedMedia, p.media.filter((m) => !A.scenes.some((s) => s.panels.some((q) => q.clips.some((c) => c.sourceId === m.id)))).length)
  assert.equal(card.id, o.scenes[0].id)
  assert.match(o.scenes[0].summary, /2 panels, 0 clips, 2 empty panels/)
})

test('outline: groups and music overlap', () => {
  const p = project(2, 1)
  const A = p.arrangement as unknown as Arrangement
  const id = A.scenes[0].id
  A.texts = [{ id: 't1', name: 'T', kind: 'title', target: 'frame', scene: id, start: 0, x: 0, y: 0, w: 1, h: 1 } as never, { id: 't2', name: 'T', kind: 'title', target: 'frame', start: 0, span: 0.5, x: 0, y: 0, w: 1, h: 1 } as never]
  A.layers = [{ id: 'l1', name: 'L', target: 'frame', start: 1000, duration: 1, x: 0, y: 0, w: 1, h: 1 } as never]
  A.music = [{ id: 'm1', sourceId: 'x', in: 0, duration: 1 }, { id: 'm2', sourceId: 'x', in: 0, duration: 100, crossfade: 0.5 }]
  const o = buildOutline({ arrangement: A, panels: p.panels, media: p.media })
  assert.equal(o.scenes[0].groups.text, 2)
  assert.equal(o.scenes[0].groups.overlays, 0)
  assert.deepEqual(o.scenes[0].musicRef?.pieces, [0, 1])
  assert.equal(sceneSummary({ panelCount: 1, clipCount: 1, emptyPanelCount: 0, groups: { text: 0, backgrounds: 0, overlays: 0 } }), '1 panel, 1 clip')
  assert.equal(layoutLabel({ kind: 'custom', rects: [] }), 'Custom')
})

test('outline: 500 scenes x 64 panels is fast', () => {
  const p = project(1, 1)
  const A = p.arrangement as unknown as Arrangement
  const base = A.scenes[0]
  A.scenes = Array.from({ length: 500 }, (_, i) => ({ ...base, id: `s${i + 1}`, start: i, panels: Array.from({ length: 64 }, (_, k) => ({ ...base.panels[0], id: `p${k + 1}`, index: k })) }))
  const t0 = Date.now()
  const o = buildOutline({ arrangement: A, panels: p.panels, media: p.media })
  assert.equal(o.scenes.length, 500)
  assert.ok(Date.now() - t0 < 500)
})

test('scene.rename: inserted only, validates, clears, survives regeneration', () => {
  const p = produce(project(), (d) => { insertScene(d.arrangement as unknown as Arrangement, 1, { duration: 2, color: '#112233' }, 30) })
  const A = p.arrangement as unknown as Arrangement
  const card = A.scenes.find((s) => s.card)!
  const gen = A.scenes.find((s) => !s.card)!
  assert.equal(planBatch(p, rename(card.id, 'Opening'), 'user', ctx).ok, true)
  assert.equal(planBatch(p, rename(gen.id, 'x'), 'user', ctx).ok, false)
  assert.equal(planBatch(p, rename('nope', 'x'), 'user', ctx).ok, false)
  const named = produce(p, (d) => applyProjectBatch(d, rename(card.id, '  Opening   act '), ctx))
  assert.equal((named.arrangement as unknown as Arrangement).scenes.find((s) => s.card)!.name, 'Opening act')
  assert.equal(card.name, undefined)
  const kept = keepCards(generateArrangement({ media: named.media, audio: [], render: named.render, panels: named.panels, seed: 1 }), named.arrangement as unknown as Arrangement)
  assert.equal(kept.scenes.find((s) => s.card)!.name, 'Opening act')
  const cleared = produce(named, (d) => applyProjectBatch(d, rename(card.id, ''), ctx))
  assert.equal('name' in (cleared.arrangement as unknown as Arrangement).scenes.find((s) => s.card)!, false)
  assert.equal(buildOutline({ arrangement: named.arrangement as unknown as Arrangement, panels: named.panels, media: named.media }).scenes.find((s) => s.inserted)!.name, 'Opening act')
})

test('visibleRange over variable row heights', () => {
  const off = rowOffsets([40, 40, 200, 40, 40])
  assert.deepEqual(off, [0, 40, 80, 280, 320, 360])
  assert.deepEqual(visibleRange(off, 0, 50, 0), { first: 0, last: 1 })
  assert.deepEqual(visibleRange(off, 100, 20, 0), { first: 2, last: 2 })
  assert.deepEqual(visibleRange(off, 270, 100, 0), { first: 2, last: 4 })
  assert.deepEqual(visibleRange(off, 5000, 100, 0), { first: 4, last: 4 })
  assert.deepEqual(visibleRange([0], 0, 100), { first: 0, last: -1 })
  const big = rowOffsets(Array.from({ length: 10_000 }, () => 30))
  const r = visibleRange(big, 150_000, 600, 0)
  assert.equal(r.first, 5000)
  assert.ok(r.last - r.first < 25)
})

test('outline rows: closed scenes are one header; opened sections add their rows; 500 scenes render a bounded window', () => {
  const p = project(4, 4)
  const A = p.arrangement as unknown as Arrangement
  const o = buildOutline({ arrangement: A, panels: p.panels, media: p.media })
  const s = o.scenes[0]
  assert.equal(outlineSceneHeight(s, new Set()), OUTLINE_HEAD_H)
  const withSecs = new Set([s.id])
  const base = outlineSceneHeight(s, withSecs)
  assert.equal(base, OUTLINE_HEAD_H + (s.musicRef ? OUTLINE_NOTE_H : 0) + 4 * OUTLINE_SEC_H)
  withSecs.add(sectionKey(s.id, 'panels'))
  assert.equal(outlineSceneHeight(s, withSecs), base + s.panels.length * OUTLINE_PANEL_H)
  const withClips = s.panels.find((q) => q.clipCount > 0)
  if (withClips) {
    withSecs.add(panelKey(s.id, withClips.index))
    assert.equal(outlineSceneHeight(s, withSecs), base + s.panels.length * OUTLINE_PANEL_H + OUTLINE_CLIPS_H)
  }
  // A section key without the scene opened changes nothing.
  assert.equal(outlineSceneHeight(s, new Set([sectionKey(s.id, 'panels')])), OUTLINE_HEAD_H)
  const heights = Array.from({ length: 500 }, () => outlineSceneHeight(s, new Set()))
  const r = visibleRange(rowOffsets(heights), 10_000, 260)
  assert.ok(r.last - r.first < 20)
})
