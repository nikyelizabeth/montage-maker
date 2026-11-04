import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { allRefs } from '../src/shared/montage/edit'
import { generateArrangement } from '../src/shared/montage/generate'
import { NOT_OPERATIONS, OPS, opByName } from '../src/shared/oplayer/defs'
import { applyProjectBatch, batchPatches, mayUseProtected, needsApproval, operationSchema, parseBatch, planBatch, planHash } from '../src/shared/oplayer/plan'
import type { Batch, LibFacts, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.jpg`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })

function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media: [item(0), item(1), item(2), item(3)], audio: [{ id: 't1', path: 'C:/m.mp3', name: 'm', duration: 60 }], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

const facts = new Map<string, LibFacts>([
  ['a9', { id: 'a9', title: 'Nine', tags: ['x'], favorite: false, folderId: null, protected: false }],
  ['p1', { id: 'p1', tags: [], favorite: false, folderId: null, protected: true }]
])
const ctx = (allowProtected = true): OpsContext => ({
  allowProtected,
  mediaItem: (id) => (facts.has(id) ? { ...item(9), id: `new-${id}`, assetId: id } : null),
  lib: (id) => facts.get(id) ?? null,
  folderExists: (id) => id === 'f1' || id === 'fp',
  folderProtected: (id) => id === 'fp',
  collection: (id) => (id === 'c1' ? ['a9'] : null)
})
const batch = (...ops: [string, Record<string, unknown>][]): Batch => ({ v: 1, label: 'test', ops: ops.map(([op, args], i) => ({ id: `o${i}`, op, args })) })

test('every operation has a closed schema and a description; names are unique', () => {
  const s = operationSchema()
  assert.equal(new Set(s.tools.map((t) => t.name)).size, OPS.length)
  for (const t of s.tools) {
    assert.ok(t.description)
    assert.equal((t.input_schema as { additionalProperties: boolean }).additionalProperties, false)
  }
  for (const n of NOT_OPERATIONS) assert.equal(opByName(n), undefined, n)
})

test('dry run changes nothing and equals the real apply; later ops see earlier ones', () => {
  const p = project()
  const before = JSON.stringify(p)
  const b = batch(['scene.add', { before: 0, duration: 2, color: '#112233', cols: 1, rows: 1 }], ['clip.trim', { ref: allRefs(p.arrangement)[0], duration: 1 }])
  const plan = planBatch(p, b, 'user', ctx())
  assert.equal(plan.ok, true, plan.errors.join())
  assert.equal(JSON.stringify(p), before)
  const next = produce(p, (d) => applyProjectBatch(d, b, ctx()))
  assert.equal(next.arrangement.scenes.length, p.arrangement.scenes.length + 1)
  assert.ok(next.arrangement.scenes[0].card)
  assert.ok(batchPatches(p, b, ctx()).length > 0)
})

test('one failing operation fails the plan and names it', () => {
  const p = project()
  const plan = planBatch(p, batch(['audio.setGain', { id: 't1', gain: 3 }], ['audio.setGain', { id: 'nope', gain: 3 }]), 'user', ctx())
  assert.equal(plan.ok, false)
  assert.match(plan.errors[0], /audio.setGain/)
})

test('validation: unknown fields, ranges, reserved keys, mixed targets, caps', () => {
  const p = project()
  assert.equal(planBatch(p, batch(['audio.setGain', { id: 't1', gain: 999 }]), 'user', ctx()).ok, false)
  assert.equal(planBatch(p, batch(['audio.setGain', { id: 't1', gain: 1, extra: 1 }]), 'user', ctx()).ok, false)
  assert.equal(planBatch(p, JSON.parse('{"v":1,"label":"x","ops":[{"id":"a","op":"audio.setGain","args":{"id":"t1","gain":1,"__proto__":{"x":1}}}]}'), 'user', ctx()).ok, false)
  assert.equal(planBatch(p, batch(['audio.setGain', { id: 't1', gain: 1 }], ['library.addTags', { ids: ['a9'], tags: ['y'] }]), 'user', ctx()).ok, false)
  assert.equal(parseBatch({ v: 1, label: 'x', ops: Array.from({ length: 51 }, (_, i) => ({ id: `${i}`, op: 'x', args: {} })) }).ok, false)
  assert.equal(parseBatch({ v: 2, label: 'x', ops: [] }).ok, false)
  assert.equal(planBatch(p, batch(['nope.op', {}]), 'user', ctx()).ok, false)
})

test('approval and protected rules by source', () => {
  const p = project()
  assert.equal(needsApproval('assistant'), true)
  assert.equal(needsApproval('user'), false)
  const add = batch(['library.addTags', { ids: ['p1'], tags: ['y'] }])
  assert.equal(planBatch(p, add, 'user', ctx(true)).ok, true)
  assert.equal(planBatch(p, add, 'view', ctx(false)).ok, false)
  assert.equal(planBatch(p, batch(['library.setTitle', { ids: ['gone'], title: 'x' }]), 'user', ctx()).ok, false)
  assert.equal(planBatch(p, batch(['library.moveAssets', { ids: ['a9'], folderId: 'zz' }]), 'user', ctx()).ok, false)
  // The index needs approval like the assistant; protected items: the assistant only with the profile setting.
  assert.equal(needsApproval('index'), true)
  assert.equal(needsApproval('view'), false)
  assert.equal(mayUseProtected('user'), true)
  assert.equal(mayUseProtected('assistant'), false)
  assert.equal(mayUseProtected('assistant', true), true)
  assert.equal(mayUseProtected('index', true), false)
  assert.equal(mayUseProtected('view', true), false)
})

test('library create operations: validation, protected targets, inverses', () => {
  const p = project()
  const mk = batch(['library.createFolder', { name: 'Trip', parent: 'f1' }])
  assert.equal(planBatch(p, mk, 'user', ctx()).ok, true)
  assert.equal(planBatch(p, batch(['library.createFolder', { name: 'Trip', parent: 'nope' }]), 'user', ctx()).ok, false)
  // A protected parent is closed to anyone who may not use protected items.
  const inProtected = batch(['library.createFolder', { name: 'Trip', parent: 'fp' }])
  assert.equal(planBatch(p, inProtected, 'user', ctx(true)).ok, true)
  assert.equal(planBatch(p, inProtected, 'assistant', ctx(false)).ok, false)
  assert.equal(planBatch(p, batch(['library.moveAssets', { ids: ['a9'], folderId: 'fp' }]), 'assistant', ctx(false)).ok, false)
  assert.equal(opByName('library.createFolder')!.undoCreated!('n1').op, 'deleteFolder')
  const coll = batch(['library.createCollection', { name: 'Best', ids: ['a9', 'a9'] }])
  assert.equal(planBatch(p, coll, 'user', ctx()).ok, true)
  assert.deepEqual(opByName('library.createCollection')!.toLibrary!(coll.ops[0]!.args), { op: 'createCollection', name: 'Best', assetIds: ['a9'] })
  assert.equal(opByName('library.createCollection')!.undoCreated!('c9').op, 'deleteCollection')
  assert.equal(planBatch(p, batch(['library.createCollection', { name: 'Best', ids: ['p1'] }]), 'assistant', ctx(false)).ok, false)
  const add = batch(['library.addToCollection', { collectionId: 'c1', ids: ['a9', 'p1'] }])
  assert.equal(planBatch(p, add, 'user', ctx()).ok, true)
  assert.equal(planBatch(p, batch(['library.addToCollection', { collectionId: 'zz', ids: ['a9'] }]), 'user', ctx()).ok, false)
  // Only what was not already in the collection is taken out again.
  assert.deepEqual(opByName('library.addToCollection')!.inverse!(add.ops[0]!.args, ctx()), [{ op: 'removeFromCollection', id: 'c1', assetIds: ['p1'] }])
  assert.deepEqual(opByName('library.addToCollection')!.inverse!({ collectionId: 'c1', ids: ['a9'] }, ctx()), [])
})

test('moveAssets asks for review by distinct item count (more than 10); other library edits at more than 20', () => {
  const p = project()
  const ids = (n: number): string[] => Array.from({ length: n }, (_, i) => `a${i}`)
  const c = ctx()
  const many = { ...c, lib: (id: string): LibFacts | null => ({ id, tags: [], favorite: false, folderId: null, protected: false }) }
  const risk = (op: string, args: Record<string, unknown>): string => planBatch(p, batch([op, args]), 'user', many).risk
  assert.equal(risk('library.moveAssets', { ids: ids(10) }), 'safe')
  assert.equal(risk('library.moveAssets', { ids: ids(11) }), 'review')
  assert.equal(risk('library.moveAssets', { ids: Array(30).fill('a1') }), 'safe')
  assert.equal(risk('library.addTags', { ids: ids(15), tags: ['x'] }), 'safe')
  assert.equal(risk('library.addTags', { ids: ids(21), tags: ['x'] }), 'review')
})

test('clip.add uses the Library item; protected items need permission; removal is review risk', () => {
  const p = project()
  const s = p.arrangement.scenes[0]
  const panel = s.panels.find((x) => x.mirrorOf === null)!
  const b = batch(['clip.add', { scene: s.id, panel: panel.id, asset: 'a9', seconds: 2 }])
  const plan = planBatch(p, b, 'assistant', ctx(false))
  assert.equal(plan.ok, true, plan.errors.join())
  assert.equal(plan.needsApproval, true)
  const next = produce(p, (d) => applyProjectBatch(d, b, ctx(false)))
  assert.ok(next.media.some((m) => m.assetId === 'a9'))
  assert.equal(planBatch(p, batch(['clip.add', { scene: s.id, panel: panel.id, asset: 'p1', seconds: 2 }]), 'view', ctx(false)).ok, false)
  assert.equal(planBatch(p, batch(['clip.remove', { refs: allRefs(p.arrangement).slice(0, 1) }]), 'user', ctx()).risk, 'review')
})

test('locked texts and app-owned scenes are refused', () => {
  let p = project()
  p = produce(p, (d) => {
    d.arrangement.texts = [{ id: 't', name: 'T', kind: 'title', target: 'frame', start: 0, x: 0, y: 0, w: 1, h: 1, blocks: [{ id: 'b', text: 'a' }], perBlock: 1, gap: 0, locked: true, style: {} } as never]
  })
  assert.equal(planBatch(p, batch(['text.update', { id: 't', text: 'b' }]), 'user', ctx()).ok, false)
  assert.equal(planBatch(p, batch(['text.remove', { id: 't' }]), 'user', ctx()).ok, false)
  const added = produce(p, (d) => applyProjectBatch(d, batch(['scene.add', { duration: 2, color: '#000000' }]), ctx()))
  const card = added.arrangement.scenes.at(-1)!
  const owned = produce(added, (d) => {
    d.arrangement.scenes.at(-1)!.card!.owner = { by: 'app', entitlement: 'x', lock: ['remove'] }
  })
  assert.equal(planBatch(owned, batch(['scene.remove', { id: card.id }]), 'user', ctx()).ok, false)
})

test('plan hash depends on the batch and the revision', () => {
  const b = batch(['audio.setGain', { id: 't1', gain: 1 }])
  assert.equal(planHash(b, 1), planHash(JSON.parse(JSON.stringify(b)), 1))
  assert.notEqual(planHash(b, 1), planHash(b, 2))
  assert.notEqual(planHash(b, 1), planHash(batch(['audio.setGain', { id: 't1', gain: 2 }]), 1))
})

test('library inverses restore the previous values', () => {
  assert.deepEqual(opByName('library.setTitle')!.inverse!({ ids: ['a9'], title: 'New' }, ctx()), [{ op: 'setTitle', ids: ['a9'], title: 'Nine' }])
  assert.deepEqual(opByName('library.addTags')!.inverse!({ ids: ['a9'], tags: ['x', 'y'] }, ctx()), [{ op: 'removeTags', ids: ['a9'], tags: ['y'] }])
})
