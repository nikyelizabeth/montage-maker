import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { defaultKeep, mergeMedia, mergeRefusal, usedMediaIds } from '../src/shared/montage/mediaMerge'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const item = (i: number, extra: Partial<MediaItem> = {}): MediaItem => ({ id: `m${i}`, path: `C:/f/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 10, height: 10, durationOverride: 2, filter: 'inherit', panels: [], ...extra })

function project(media: MediaItem[]): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media, audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  const a = generateArrangement(r)
  return { version: 4, ...r, arrangement: { ...a, edited: true } } as Project
}

const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const op = (keep: string, remove: string[]): Batch => ({ v: 1, label: 't', ops: [{ id: 'o1', op: 'media.mergeDuplicates', args: { keep, remove } }] })
const timeline = (p: Project): string => JSON.stringify(p.arrangement.scenes.map((s) => ({ id: s.id, start: s.start, d: s.duration, p: s.panels.map((x) => x.clips.map((c) => [c.id, c.start, c.duration])) })))
const sources = (p: Project): string[] => p.arrangement.scenes.flatMap((s) => s.panels.flatMap((x) => x.clips.map((c) => c.sourceId ?? '')))

test('merge: clips follow the kept item, timeline is identical, entries are removed', () => {
  const p = project([item(0), item(1), item(2), item(3)])
  const before = timeline(p)
  assert.ok(usedMediaIds(p.arrangement).has('m1'))
  const next = produce(p, (d) => void mergeMedia(d as Project, { keep: 'm0', remove: ['m1', 'm2'] }))
  assert.equal(timeline(next), before)
  assert.deepEqual(next.media.map((m) => m.id), ['m0', 'm3'])
  const ids = new Set(next.media.map((m) => m.id))
  for (const s of sources(next)) assert.ok(ids.has(s), s)
  assert.ok(!sources(next).includes('m1') && !sources(next).includes('m2'))
})

test('merge: panel assignments are unioned; a shared item stays shared', () => {
  const a = project([item(0, { panels: [1] }), item(1, { panels: [0, 2] })])
  assert.deepEqual(produce(a, (d) => void mergeMedia(d as Project, { keep: 'm0', remove: ['m1'] })).media[0].panels, [0, 1, 2])
  const b = project([item(0, { panels: [1] }), item(1, { panels: [] })])
  assert.deepEqual(produce(b, (d) => void mergeMedia(d as Project, { keep: 'm0', remove: ['m1'] })).media[0].panels, [])
})

test('refusals: unknown, self, repeated, protected with plain', () => {
  const p = project([item(0), item(1), item(2, { path: 'mmlib:x/2' })])
  assert.equal(mergeRefusal(p, { keep: 'm0', remove: ['m1'] }), null)
  assert.ok(mergeRefusal(p, { keep: 'zz', remove: ['m1'] }))
  assert.ok(mergeRefusal(p, { keep: 'm0', remove: ['m0'] }))
  assert.ok(mergeRefusal(p, { keep: 'm0', remove: ['m1', 'm1'] }))
  assert.ok(mergeRefusal(p, { keep: 'm0', remove: [] }))
  assert.ok(mergeRefusal(p, { keep: 'm0', remove: ['m2'] }))
  assert.ok(mergeRefusal(p, { keep: 'm2', remove: ['m0'] }))
})

test('default keep: used by clips first, then earliest', () => {
  const p = project([item(0), item(1), item(2)])
  const only = produce(p, (d) => {
    for (const s of d.arrangement.scenes) for (const x of s.panels) for (const c of x.clips) if (c.sourceId === 'm0' || c.sourceId === 'm1') c.sourceId = 'm2'
  })
  assert.equal(defaultKeep(only, ['m0', 'm1', 'm2']), 'm2')
  assert.equal(defaultKeep(p, ['m2', 'm1']), 'm1')
})

test('repeated intentional use of one item is untouched', () => {
  const p = project([item(0), item(1)])
  const uses = sources(p).filter((s) => s === 'm0').length
  const next = produce(p, (d) => void mergeMedia(d as Project, { keep: 'm0', remove: ['m1'] }))
  assert.ok(sources(next).filter((s) => s === 'm0').length >= uses)
})

test('media.mergeDuplicates: review risk, plan, apply, undo', () => {
  const p = project([item(0), item(1), item(2)])
  const plan = planBatch(p, op('m0', ['m1']), 'user', ctx)
  assert.equal(plan.ok, true, plan.errors.join())
  assert.equal(plan.risk, 'review')
  assert.equal(planBatch(p, op('m0', ['nope']), 'user', ctx).ok, false)
  const undo: unknown[] = []
  const next = produce(p, (d) => void applyProjectBatch(d, op('m0', ['m1']), ctx), (_pa, inv) => void undo.push(...inv))
  assert.equal(next.media.length, 2)
  assert.ok(undo.length > 0)
  assert.equal(p.media.length, 3)
})
