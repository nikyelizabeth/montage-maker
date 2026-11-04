import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement } from '../src/shared/montage/model'
import { insertScene } from '../src/shared/montage/scenes'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const dup = (id: string): Batch => ({ v: 1, label: 't', ops: [{ id: 'o0', op: 'scene.duplicate', args: { id } }] })
const A = (p: Project): Arrangement => p.arrangement as unknown as Arrangement

function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, layout: 1 }
  const r = { media: [item(0), item(1)], audio: [], render, panels: normalizePanels([], render.layout), seed: 1 }
  const p = { version: 4, ...r, arrangement: generateArrangement(r) } as Project
  return produce(p, (d) => {
    const a = A(d as Project)
    const c = insertScene(a, 1, { duration: 2, color: '#112233', panels: { kind: 'grid', cols: 2, rows: 1 } }, 30)
    c.name = 'Opening'
    c.panels[0].link = 'lk'
    c.panels[0].clips.push({ id: 'p1.1', sourceId: 'm0', start: 0, duration: 2, hold: 0, filter: 'none' })
    a.texts = [{ id: 'T1', name: 'T', kind: 'title', target: 'frame', scene: c.id, start: 0, x: 0, y: 0, w: 1, h: 1, blocks: [] } as never]
    a.layers = [{ id: 'L1', name: 'L', target: 'clip', clip: 'p1.1', start: 0, duration: 1, x: 0, y: 0, w: 1, h: 1, link: 'z' } as never]
  })
}

test('scene.duplicate: unique ids, no shared references, following scenes shift, undo by immutability', () => {
  const p = project()
  const card = A(p).scenes.find((s) => s.card)!
  const n = A(p).scenes.length
  const total = A(p).duration
  const plan = planBatch(p, dup(card.id), 'user', ctx)
  assert.equal(plan.ok, true, JSON.stringify(plan))
  const q = produce(p, (d) => applyProjectBatch(d, dup(card.id), ctx))
  const a = A(q)
  assert.equal(a.scenes.length, n + 1)
  const i = a.scenes.findIndex((s) => s.id === card.id)
  const copy = a.scenes[i + 1]
  assert.ok(copy.card)
  assert.notEqual(copy.id, card.id)
  assert.equal(new Set(a.scenes.map((s) => s.id)).size, a.scenes.length)
  assert.equal(copy.name, 'Opening copy')
  assert.equal(copy.start, card.start + card.duration)
  assert.ok(Math.abs(a.duration - (total + card.duration)) < 1e-9)
  assert.equal(copy.panels[0].link, undefined)
  const cid = copy.panels[0].clips[0].id
  assert.notEqual(cid, 'p1.1')
  assert.equal(a.texts!.length, 2)
  assert.equal(a.texts!.filter((t) => t.scene === copy.id).length, 1)
  assert.equal(new Set(a.texts!.map((t) => t.id)).size, 2)
  assert.equal(a.layers!.length, 2)
  const cl = a.layers!.find((l) => l.id !== 'L1')!
  assert.equal(cl.clip, cid)
  assert.equal(cl.link, undefined)
  assert.equal(a.layers!.find((l) => l.id === 'L1')!.clip, 'p1.1')
  // no shared references with the original
  assert.notEqual(copy.panels[0], a.scenes[i].panels[0])
  assert.notEqual(copy.panels[0].clips[0], a.scenes[i].panels[0].clips[0])
  assert.notEqual(copy.card, a.scenes[i].card)
  // original project untouched (undo restores it)
  assert.equal(A(p).scenes.length, n)
})

test('scene.duplicate: refuses generated scenes and unknown ids', () => {
  const p = project()
  const gen = A(p).scenes.find((s) => !s.card)!
  assert.equal(planBatch(p, dup(gen.id), 'user', ctx).ok, false)
  assert.equal(planBatch(p, dup('nope'), 'user', ctx).ok, false)
})
