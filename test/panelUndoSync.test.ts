import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApprovals, type ApprovalBinding } from '../src/main/opsApproval'
import { normalizeProject } from '../src/shared/montage/migrate'
import type { Arrangement } from '../src/shared/montage/model'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const approvals = createApprovals()
;(globalThis as unknown as { window: unknown }).window = {
  api: {
    ops: {
      audit: async () => undefined,
      policy: async () => ({ allowProtected: false }),
      approve: async (b: ApprovalBinding, confirmed?: boolean) => approvals.mint(b, confirmed),
      redeem: async (t: string, b: ApprovalBinding) => approvals.redeem(t, b)
    },
    library: { op: async () => ({}) }
  }
}

const store = await import('../src/renderer/src/store/project')
const { applyProjectOps } = await import('../src/renderer/src/store/ops')

const items = (n: number): MediaItem[] =>
  Array.from({ length: n }, (_, i) => ({ id: `m${i}`, path: `C:/x/${i}.jpg`, name: `${i}.jpg`, kind: 'image' as const, naturalDuration: null, width: 10, height: 10, durationOverride: null, filter: 'inherit' as const, panels: [i % 4] }))

/** Save and reopen: the file goes through the loader's normalisation (which rebuilds the layout count from the template). */
function reopen(): void {
  const saved = JSON.parse(JSON.stringify(store.getState().project))
  store.load(normalizeProject(saved), 'C:/p.montage.json')
}

const arr = (p: Project): Arrangement => p.arrangement as unknown as Arrangement

function load(): void {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 4 })
  store.load({ ...p, media: items(8) }, 'C:/p.montage.json')
}

/** Panel count, layout count, panel configs, each scene's panels and the Timeline rows must agree. */
function agree(label: string): number {
  const p = store.getState().project
  const n = p.render.layout
  for (const s of arr(p).scenes) {
    if (s.card) continue
    assert.equal(s.panels.length, n, `${label}: scene panels ${s.panels.length} vs layout ${n}`)
    if (s.layout.kind === 'custom') assert.equal(s.layout.rects.length, n, `${label}: custom rects`)
  }
  assert.ok(p.panels.length >= n, `${label}: panel configs`)
  return n
}

const dup = { v: 1, label: 'Duplicate panel', ops: [{ id: 'd', op: 'panel.duplicate', args: { panel: 3 } }] }
const add = { v: 1, label: 'Add panel', ops: [{ id: 'a', op: 'panel.add', args: {} }] }

test('duplicate, undo, duplicate, redo, save/load: counts agree', () => {
  load()
  assert.equal(agree('start'), 4)
  assert.equal(applyProjectOps(dup, 'user').ok, true)
  assert.equal(agree('dup'), 5)
  store.undo()
  assert.equal(agree('undo'), 4)
  assert.equal(applyProjectOps(dup, 'user').ok, true)
  assert.equal(agree('dup2'), 5)
  store.undo()
  store.redo()
  assert.equal(agree('redo'), 5)
  reopen()
  assert.equal(agree('reload'), 5)
})

test('add panel, undo, redo, save/load: counts agree', () => {
  load()
  assert.equal(applyProjectOps(add, 'user').ok, true)
  assert.equal(store.getState().project.render.layout, 5)
  store.undo()
  assert.equal(agree('undo'), 4)
  store.redo()
  assert.equal(store.getState().project.render.layout, 5)
  store.undo()
  assert.equal(applyProjectOps(add, 'user').ok, true)
  assert.equal(store.getState().project.render.layout, 5)
  reopen()
  assert.equal(store.getState().project.render.layout, 5)
  assert.equal(store.getState().project.panels.length >= 5, true)
})

test('draw panel (panel.add + scene.addPanel) and delete panel: undo/redo/save agree', () => {
  load()
  const sid = arr(store.getState().project).scenes[0].id
  const draw = { v: 1, label: 'Draw panel', ops: [{ id: 'o1', op: 'panel.add', args: {} }, { id: 'o2', op: 'scene.addPanel', args: { id: sid, x: 0.1, y: 0.1, w: 0.3, h: 0.3 } }] }
  assert.equal(applyProjectOps(draw, 'user').ok, true)
  assert.equal(store.getState().project.render.layout, 5)
  store.undo()
  assert.equal(agree('undo draw'), 4)
  store.redo()
  assert.equal(store.getState().project.render.layout, 5)
  store.undo()
  assert.equal(applyProjectOps(draw, 'user').ok, true)
  assert.equal(store.getState().project.render.layout, 5)
  const del = { v: 1, label: 'Remove panel', ops: [{ id: 'r', op: 'panel.remove', args: { panel: 4 } }] }
  assert.equal(applyProjectOps(del, 'user').ok, true)
  assert.equal(store.getState().project.render.layout, 4)
  store.undo()
  assert.equal(store.getState().project.render.layout, 5)
  store.redo()
  assert.equal(store.getState().project.render.layout, 4)
  reopen()
  assert.equal(agree('reload'), 4)
})
