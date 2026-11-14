import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { applyPatches, produce, type Patch } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Layer, TextScript } from '../src/shared/montage/model'
import { ALL_PANELS_OPEN, PANEL_HOLDERS, addButtonState, addPanel, addRefusal, describeRemove, insertMap, moveButtonState, moveMap, movePanel, moveRefusal, panelOpMessage, planRemove, remapIndexList, removeButtonState, removeMap, removePanel, removeRefusal, resetAutoPanelSet } from '../src/shared/montage/panelStructure'
import { panelRects, parseResolution } from '../src/shared/montage/layouts'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, MAX_PANELS, type MediaItem, type Project } from '../src/shared/types'

const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const item = (i: number, panels: number[]): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels })

function project(layout = 4): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, layout }
  const media = Array.from({ length: layout * 2 }, (_, i) => item(i, [i % layout]))
  const r = { media, audio: [], render, panels: normalizePanels([], layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T
const clipsByPanelId = (p: Project): Map<string, string[]> =>
  new Map(p.arrangement.scenes.flatMap((s) => s.panels.map((q): [string, string[]] => [`${s.id}/${q.id}`, q.clips.map((c) => `${c.id}:${c.sourceId}`)])))

test('holder registry lists every panel number declared in model.ts and types.ts', () => {
  const known = new Set(PANEL_HOLDERS.map((h) => h.id))
  const found: string[] = []
  for (const f of ['src/shared/montage/model.ts', 'src/shared/types.ts']) {
    let cur = ''
    for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
      const i = /^export (?:interface|type) (\w+)/.exec(line)
      if (i) cur = i[1]
      const m = /^\s+(panel|panels|mirrorOf|index)\??: (number\[\]|number(?: \| null)?)\s*$/.exec(line)
      if (m && (m[1] !== 'index' || cur === 'ScenePanel')) found.push(`${cur}.${m[1]}`)
    }
  }
  assert.ok(found.length >= 5, found.join())
  for (const id of found) assert.ok(known.has(id), `unregistered panel holder ${id}`)
})

test('maps: remove and insert; lists stay sorted and unique', () => {
  const m = removeMap(2)
  assert.deepEqual([0, 1, 2, 3, 4].map(m), [0, 1, null, 2, 3])
  assert.deepEqual([0, 1, 2, 3].map(insertMap(1)), [0, 2, 3, 4])
  assert.deepEqual(remapIndexList(m, [4, 2, 0, 3]), [0, 2, 3])
})

test('removePanel: every reference keeps pointing at the same panel', () => {
  for (const n of [2, 4, 8]) {
    for (let k = 0; k < n; k++) {
      const p = project(n)
      const before = clipsByPanelId(p)
      const idsBefore = p.arrangement.scenes[0].panels.map((q) => q.id)
      assert.equal(removeRefusal(p, k), null)
      removePanel(p, k)
      assert.equal(p.render.layout, n - 1)
      assert.equal(p.panels.length >= n - 1, true)
      const s = p.arrangement.scenes[0]
      assert.deepEqual(s.panels.map((q) => q.index), Array.from({ length: n - 1 }, (_, i) => i))
      assert.equal(s.panels.some((q) => q.id === idsBefore[k]), false)
      const after = clipsByPanelId(p)
      for (const [key, clips] of after) assert.deepEqual(clips, before.get(key), key)
      // Media assigned to a later panel is now assigned to the shifted number; its clips sit in that panel.
      for (const m of p.media) {
        const was = Number(m.id.slice(1)) % n
        if (was === k) assert.deepEqual(m.panels, [])
        else assert.deepEqual(m.panels, [was > k ? was - 1 : was])
      }
    }
  }
})

test('removePanel: texts, overlays, mirrors, links and inserted scenes', () => {
  const p = project(4)
  const s = p.arrangement.scenes[0]
  const clipOn1 = s.panels[1].clips[0].id
  const t = (id: string, panel: number): TextScript => ({ id, name: id, kind: 'title', target: 'panel', scene: s.id, panel, start: 0, x: 0, y: 0, w: 1, h: 1, blocks: [{ id: 'b', text: 'x' }], perBlock: 1, gap: 0 } as never)
  const l = (id: string, over: Partial<Layer>): Layer => ({ id, name: id, target: 'panel', scene: s.id, start: 0, duration: 1, x: 0, y: 0, w: 1, h: 1, ...over }) as never
  p.arrangement.texts = [t('t1', 1), t('t3', 3), { ...t('tf', 0), target: 'frame', scene: undefined } as never]
  p.arrangement.layers = [l('l1', { panel: 1 }), l('lc', { target: 'clip', clip: clipOn1 }), l('l2', { panel: 2 }), l('lk', { target: 'clip', clip: s.panels[2].clips[0].id })]
  s.panels[3] = { ...s.panels[3], mirrorOf: 1, clips: [], length: 0 }
  p.panels[2] = { ...p.panels[2], source: 'mirror', mirrorOf: 1 }
  p.panels[3] = { ...p.panels[3], source: 'mirror', mirrorOf: 2 }
  p.arrangement.scenes.push({ id: 'card1', start: s.duration, duration: 2, layout: { kind: 'grid', cols: 2, rows: 1 }, panels: [{ id: 'p1', index: 0, mirrorOf: null, flip: 'none', offset: 0, length: 0, clips: [], itemCount: 0, passLength: 0 }, { id: 'p2', index: 1, mirrorOf: null, flip: 'none', offset: 0, length: 0, clips: [], itemCount: 0, passLength: 0 }], card: { color: '#000000' } })
  p.arrangement.texts.push({ ...t('tc', 1), scene: 'card1' } as never)
  const cardBefore = clone(p.arrangement.scenes[1])
  const plan = planRemove(p, 1)
  assert.equal(plan.texts, 1)
  assert.equal(plan.overlays, 2)
  assert.equal(plan.mirrors, 2)
  assert.equal(describeRemove(plan, 1)[0].startsWith('Panel 2 goes'), true)
  removePanel(p, 1)
  assert.deepEqual(p.arrangement.texts!.map((x) => `${x.id}:${x.panel ?? '-'}`), ['t3:2', 'tf:0', 'tc:1'])
  assert.deepEqual(p.arrangement.layers!.map((x) => `${x.id}:${x.panel ?? '-'}`), ['l2:1', 'lk:-'])
  // Recipe mirror of the removed panel plays its own media; the other mirror follows its (shifted) target.
  assert.equal(p.panels[1].source, 'auto')
  assert.equal(p.panels[2].source, 'mirror')
  assert.equal(p.panels[2].mirrorOf, 1)
  // Scene mirror of the removed panel is empty and independent.
  const q = p.arrangement.scenes[0].panels.find((x) => x.index === 2)!
  assert.equal(q.mirrorOf, null)
  assert.equal(q.clips.length, 0)
  assert.deepEqual(p.arrangement.scenes[1], cardBefore)
  assert.equal(p.arrangement.scenes[0].fixed, true)
  assert.equal(p.arrangement.scenes[0].layout.kind, 'custom')
})

test('removePanel: the scene layout loses that rectangle only', () => {
  const p = project(4)
  const before = p.arrangement.scenes[0].layout
  removePanel(p, 0)
  const after = p.arrangement.scenes[0].layout
  assert.notDeepEqual(after, before)
  assert.equal(after.kind, 'custom')
  assert.equal(after.kind === 'custom' ? after.rects.length : -1, 3)
})

test('refusals: last panel, missing panel, all-open cap; Automatic allows add/remove', () => {
  assert.equal(removeRefusal(project(1), 0), 'A montage needs at least one panel.')
  assert.ok(removeRefusal(project(2), 5))
  const auto = project(2)
  auto.render.autoLayout = { ...DEFAULT_AUTO_LAYOUT, enabled: true }
  assert.equal(addRefusal(auto), null)
  assert.equal(removeRefusal(auto, 0), null)
  assert.ok(moveRefusal(auto, 0, 1))
  const full = project(2)
  full.render.layout = MAX_PANELS
  assert.equal(addRefusal(full), ALL_PANELS_OPEN)
})

test('button states and result messages', () => {
  const p = project(3)
  assert.deepEqual(addButtonState(p).enabled, true)
  assert.match(addButtonState(p).title, /panel 4/)
  assert.equal(removeButtonState(p, 1).enabled, true)
  assert.equal(removeButtonState(p, 9).enabled, false)
  assert.equal(removeButtonState(project(1), 0).title, 'A montage needs at least one panel.')
  const auto = project(3)
  auto.render.autoLayout = { ...DEFAULT_AUTO_LAYOUT, enabled: true }
  assert.equal(addButtonState(auto).enabled, true)
  assert.match(addButtonState(auto).title, /reflow the automatic layout/)
  assert.equal(removeButtonState(auto, 0).enabled, true)
  const full = project(2)
  full.render.layout = MAX_PANELS
  assert.equal(addButtonState(full).title, ALL_PANELS_OPEN)
  assert.match(panelOpMessage('add', 4), /Added panel 4/)
  const plan = { scenes: 1, clips: 2, texts: 1, overlays: 0, mirrors: 0, assigned: 0 }
  assert.match(panelOpMessage('remove', 0, plan), /and 3 items on it/)
  assert.doesNotMatch(panelOpMessage('remove', 0, { ...plan, clips: 0, texts: 0 }), /items?/)
})

test('Automatic add: grows panel set, stays Automatic, reflow has no overlaps', () => {
  const base = project(2)
  base.render.autoLayout = { ...DEFAULT_AUTO_LAYOUT, enabled: true, maxPanels: 2, minPanels: 1 }
  base.arrangement = generateArrangement(base)
  assert.equal(base.render.autoLayout.enabled, true)
  addPanel(base)
  assert.equal(base.render.layout, 3)
  assert.equal(base.render.autoLayout?.enabled, true)
  assert.ok((base.render.autoLayout?.maxPanels ?? 0) >= 3)
  assert.ok((base.render.autoLayout?.minPanels ?? 0) >= 3)
  assert.equal(base.arrangement.edited, false)
  // settle-equivalent: regenerate with the new panel set
  base.arrangement = generateArrangement(base)
  assert.equal(base.render.autoLayout?.enabled, true)
  const [W, H] = parseResolution(base.render.resolution)
  for (const s of base.arrangement.scenes) {
    assert.ok(s.panels.length >= 3, `scene ${s.id} should reflow to ≥3 panels`)
    const rects = panelRects(s.layout, W, H).slice(0, s.panels.length)
    assert.ok(rects.length >= 1)
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i]
        const b = rects[j]
        const ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x))
        const oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
        assert.equal(ox * oy, 0, `overlap in scene ${s.id}`)
      }
    }
  }
})

test('Automatic remove: stays Automatic and clears hand-edit so settle can reflow', () => {
  const base = project(3)
  base.render.autoLayout = { ...DEFAULT_AUTO_LAYOUT, enabled: true, maxPanels: 4 }
  base.arrangement = generateArrangement(base)
  base.arrangement.edited = true
  removePanel(base, 1)
  assert.equal(base.render.layout, 2)
  assert.equal(base.render.autoLayout?.enabled, true)
  assert.equal(base.arrangement.edited, false)
  base.arrangement = generateArrangement(base)
  assert.ok(base.arrangement.scenes.every((s) => s.panels.length >= 1))
})

test('Automatic Reset layout restores default panel set', () => {
  const base = project(2)
  base.render.autoLayout = { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 8 }
  base.render.layout = 8
  resetAutoPanelSet(base)
  assert.equal(base.render.autoLayout?.enabled, true)
  assert.equal(base.render.autoLayout?.minPanels, DEFAULT_AUTO_LAYOUT.minPanels)
  assert.equal(base.render.autoLayout?.maxPanels, DEFAULT_AUTO_LAYOUT.maxPanels)
  assert.equal(base.render.layout, DEFAULT_AUTO_LAYOUT.maxPanels)
  assert.equal(base.arrangement.edited, false)
})

test('addPanel: count, config, custom layouts; scenes untouched', () => {
  const p = project(3)
  const scenes = clone(p.arrangement.scenes)
  p.panels[3] = { ...p.panels[0], name: 'old spare' } as never
  const i = addPanel(p)
  assert.equal(i, 3)
  assert.equal(p.render.layout, 4)
  assert.equal(p.panels[3].name, undefined)
  assert.deepEqual(p.arrangement.scenes, scenes)
  const c = project(2)
  c.render.template = { kind: 'custom', rects: [{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 1 }] }
  addPanel(c)
  assert.equal(c.render.template.kind === 'custom' ? c.render.template.rects.length : -1, 3)
  removePanel(c, 0)
  assert.equal(c.render.template.kind === 'custom' ? c.render.template.rects.length : -1, 2)
  const g = project(3)
  g.render.template = { kind: 'grid', cols: 2, rows: 2 }
  addPanel(g)
  assert.deepEqual(g.render.template, { kind: 'grid', cols: 2, rows: 2 })
})

const op = (name: string, args: Record<string, unknown>): Batch => ({ v: 1, label: 't', ops: [{ id: 'o0', op: name, args }] })

test('moveMap is a permutation; movePanel keeps every reference on the same panel', () => {
  for (const [f, t] of [[0, 2], [2, 0], [1, 3], [3, 1]]) {
    const m = moveMap(f, t)
    assert.deepEqual([0, 1, 2, 3].map(m).sort(), [0, 1, 2, 3])
    assert.equal(m(f), t)
  }
  const p = project(4)
  p.panels = normalizePanels(p.panels, 4)
  p.panels[0] = { ...p.panels[0], name: 'First' }
  p.panels[3] = { ...p.panels[3], source: 'mirror', mirrorOf: 0 }
  const s = p.arrangement.scenes[0]
  const idsAt = s.panels.map((q) => q.id)
  const clips = clipsByPanelId(p)
  assert.equal(moveRefusal(p, 0, 2), null)
  movePanel(p, 0, 2)
  assert.equal(p.render.layout, 4)
  assert.equal(p.panels[2].name, 'First')
  assert.equal(p.panels[3].mirrorOf, 2)
  const s2 = p.arrangement.scenes[0]
  assert.deepEqual(s2.panels.map((q) => q.index), [0, 1, 2, 3])
  assert.equal(s2.panels[2].id, idsAt[0])
  for (const [key, c] of clipsByPanelId(p)) assert.deepEqual(c, clips.get(key), key)
  for (const m of p.media) assert.deepEqual(m.panels, [moveMap(0, 2)(Number(m.id.slice(1)) % 4)])
})

test('panel.move: refusals, op, undo', () => {
  const p = project(4)
  assert.equal(moveRefusal(p, 1, 1), 'The panel is already there.')
  assert.ok(moveRefusal(p, 0, 9))
  assert.equal(moveButtonState(p, 0, -1).enabled, false)
  assert.equal(moveButtonState(p, 3, 1).enabled, false)
  assert.equal(moveButtonState(p, 1, 1).enabled, true)
  const plan = planBatch(p, op('panel.move', { panel: 1, to: 2 }), 'user', ctx)
  assert.equal(plan.ok, true)
  assert.equal(plan.risk, 'safe')
  assert.equal(planBatch(p, op('panel.move', { panel: 1, to: 1 }), 'user', ctx).ok, false)
  const original = clone(p)
  const inverse: Patch[] = []
  const next = produce(p, (d) => applyProjectBatch(d, op('panel.move', { panel: 1, to: 2 }), ctx), (_pa, inv) => { inverse.push(...inv) })
  assert.equal(next.arrangement.scenes[0].panels[2].id, p.arrangement.scenes[0].panels[1].id)
  assert.deepEqual(p, original)
  assert.deepEqual(applyPatches(next, inverse), original)
})

test('panel.add / panel.remove: plan, risk, apply and undo', () => {
  const p = project(4)
  const add = planBatch(p, op('panel.add', {}), 'user', ctx)
  assert.equal(add.ok, true)
  assert.equal(add.risk, 'safe')
  const rem = planBatch(p, op('panel.remove', { panel: 1 }), 'user', ctx)
  assert.equal(rem.ok, true)
  assert.equal(rem.risk, 'review')
  assert.equal(planBatch(p, op('panel.remove', { panel: 9 }), 'user', ctx).ok, false)
  const original = clone(p)
  const patches: Patch[] = []
  const inverse: Patch[] = []
  const next = produce(p, (d) => applyProjectBatch(d, op('panel.remove', { panel: 1 }), ctx), (pa, inv) => { patches.push(...pa); inverse.push(...inv) })
  assert.equal(next.render.layout, 3)
  assert.deepEqual(p, original)
  assert.deepEqual(applyPatches(next, inverse), original)
})
