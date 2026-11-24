import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyPatches, enablePatches, produce, produceWithPatches } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizeProject, deriveRequires } from '../src/shared/montage/migrate'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import { applyOp, DEFAULT_QUERY, emptyIndex, queryAssets, type Asset, type DomainIndex } from '../src/shared/library'
import { DEFAULT_CREDITS } from '../src/shared/montage/credits'
import { placeSfx, SfxSpottingError, sfxCreditRows, withSfxCredits } from '../src/shared/music/sfxSpotting'

enablePatches()

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media: [item(0), item(1)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const batch = (op: string, args: Record<string, unknown>): Batch => ({ v: 1, label: 'sfx', ops: [{ id: 'o0', op, args }] })
const run = (p: Project, op: string, args: Record<string, unknown>): Project => {
  const b = batch(op, args)
  const plan = planBatch(p, b, 'user', ctx)
  assert.equal(plan.ok, true, plan.errors.join())
  return produce(p, (d) => applyProjectBatch(d, b, ctx))
}
const refused = (p: Project, op: string, args: Record<string, unknown>): boolean => !planBatch(p, batch(op, args), 'user', ctx).ok

const CCBY = { markerId: 'mk1', assetId: 'a1', license: 'cc-by', attribution: 'Door slam by Ann (CC BY 4.0)' }

test('sfx.place / sfx.remove: one undo step each, link and marker pointer kept together', () => {
  const p1 = run(project(), 'marker.add', { t: 2.5, name: 'Door' })
  const b = batch('sfx.place', CCBY)
  const [p2, , inverse] = produceWithPatches(p1, (d) => applyProjectBatch(d, b, ctx))
  assert.equal(p2.arrangement.sfxLinks?.length, 1)
  assert.equal(p2.arrangement.sfxLinks![0].t, 2.5)
  assert.equal(p2.arrangement.markers![0].sfx, 'sfx1')
  assert.deepEqual(deriveRequires(p2), ['markers', 'sfx-spotting'])
  const undone = applyPatches(p2, inverse)
  assert.equal(undone.arrangement.sfxLinks, undefined)
  assert.equal(undone.arrangement.markers![0].sfx, undefined)
  const p3 = run(p2, 'sfx.remove', { id: 'sfx1' })
  assert.equal(p3.arrangement.sfxLinks, undefined)
  assert.equal(p3.arrangement.markers![0].sfx, undefined)
})

test('sfx.place refuses unlicensed, missing attribution, unknown marker, bad id', () => {
  const p = run(project(), 'marker.add', { t: 1 })
  assert.ok(refused(p, 'sfx.place', { ...CCBY, license: 'commercial' }))
  assert.ok(refused(p, 'sfx.place', { markerId: 'mk1', assetId: 'a1', license: 'cc-by' }))
  assert.ok(refused(p, 'sfx.place', { ...CCBY, markerId: 'nope' }))
  assert.ok(refused(p, 'sfx.remove', { id: 'sfx9' }))
})

test('deleting a marker drops its placement in the same step', () => {
  const p = run(run(project(), 'marker.add', { t: 1 }), 'sfx.place', CCBY)
  const q = run(p, 'marker.remove', { id: 'mk1' })
  assert.equal(q.arrangement.sfxLinks, undefined)
})

test('sealed asset with a locked area is refused by the placement check', () => {
  const m = [{ id: 'mk1', t: 1 }]
  assert.throws(() => placeSfx([], { markers: m, asset: { id: 'a1', provenance: { license: 'user-owned' }, sealed: true }, areaUnlocked: false }, 'mk1'), SfxSpottingError)
})

test('sfxLinks survive normalisation and invalid ones are dropped', () => {
  const p = run(run(project(), 'marker.add', { t: 1 }), 'sfx.place', CCBY)
  const dirty = produce(p, (d) => { d.arrangement.sfxLinks!.push({ id: 'bad', markerId: 'mk1', assetId: 'x', t: 1, license: 'gpl' as never }) })
  const n = normalizeProject(dirty)
  assert.equal(n.arrangement.sfxLinks?.length, 1)
})

const asset = (id: string, extra: Partial<Asset> = {}): Asset => ({ id, kind: 'audio', storage: { type: 'reference', path: `C:/s/${id}.wav` }, originalName: `${id}.wav`, size: 1, mtimeMs: 1, folderId: null, favorite: false, tags: [], importedAt: '2026-01-01T00:00:00Z', ...extra }) as Asset

test('Library setSfx persists provenance and the sfx filter narrows results', () => {
  const ix: DomainIndex = { ...emptyIndex(null), assets: [asset('a1'), asset('a2')] }
  let n = 0
  const set = (ids: string[], license: string, attribution = ''): ReturnType<typeof applyOp> => applyOp([ix], { op: 'setSfx', ids, license, attribution }, () => `id${++n}`, '2026-11-23T00:00:00Z')
  assert.ok(!set(['a1'], ' CC-BY ', 'Door by Ann').error)
  assert.deepEqual(ix.assets[0].sfx, { license: 'cc-by', attribution: 'Door by Ann' })
  const view = { assets: ix.assets, folders: [], collections: [], recent: [] }
  const ids = (sfx: 'any' | 'usable' | 'unknown'): string[] => queryAssets(view, { ...DEFAULT_QUERY, sfx }).map((a) => a.id).sort()
  assert.deepEqual(ids('any'), ['a1', 'a2'])
  assert.deepEqual(ids('usable'), ['a1'])
  assert.deepEqual(ids('unknown'), ['a2'])
  assert.ok(!set(['a1'], '').error)
  assert.equal(ix.assets[0].sfx, undefined)
  assert.ok(set(['missing'], 'cc0').error)
})

test('CC BY attribution reaches a new credits roll, once', () => {
  const links = [
    { id: 'sfx1', markerId: 'mk1', assetId: 'a1', t: 1, license: 'cc-by' as const, attribution: 'Door slam by Ann (CC BY 4.0)' },
    { id: 'sfx2', markerId: 'mk2', assetId: 'a1', t: 2, license: 'cc-by' as const, attribution: 'Door slam by Ann (CC BY 4.0)' }
  ]
  assert.equal(sfxCreditRows(links).filter((r) => r.kind === 'name').length, 1)
  const spec = withSfxCredits(DEFAULT_CREDITS, links)
  assert.ok(spec.rows.some((r) => r.kind === 'name' && r.text === 'Door slam by Ann (CC BY 4.0)'))
  assert.equal(withSfxCredits(spec, links).rows.length, spec.rows.length)
  assert.equal(withSfxCredits(DEFAULT_CREDITS, []), DEFAULT_CREDITS)
})
