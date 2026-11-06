import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  addLink, cacheKey, extractStandalone, findCycles, linkStatus, loadDocumentSet, packageManifest, relinkByHash,
  staleDependants, undoOwner, validateDocumentSet, wouldCreateCycle,
  type AssetLink, type DocumentRecord, type DocumentSet
} from '../src/shared/documents/model'

const doc = (id: string, over: Partial<DocumentRecord> = {}): DocumentRecord => ({ id, kind: 'video-timeline', name: id, version: 1, contentHash: `h-${id}`, profileId: 'p1', links: [], ...over })
const link = (id: string, from: string, to: string, over: Partial<AssetLink> = {}): AssetLink => ({ id, from, to, mode: 'live', ...over })
const set = (documents: DocumentRecord[], frozen: DocumentSet['frozen'] = []): DocumentSet => ({ formatVersion: 1, documents, frozen })
const hash = (s: string): string => `#${s}`

test('legacy projects load as one implicit video timeline, unchanged', () => {
  for (const raw of [undefined, null, {}, { documents: 'x' }]) {
    const r = loadDocumentSet(raw, { id: 'proj', name: 'Old' })
    assert.equal(r.migrated, true)
    assert.equal(r.set.documents.length, 1)
    assert.equal(r.set.documents[0].kind, 'video-timeline')
    assert.deepEqual(r.issues, [])
  }
})

test('a stored set loads without migration and is validated', () => {
  const s = set([doc('a'), doc('b')])
  const r = loadDocumentSet(s, { id: 'x', name: 'x' })
  assert.equal(r.migrated, false)
  assert.deepEqual(r.issues, [])
})

test('cycles are refused at link time, self-links included', () => {
  const s = set([doc('a', { links: [link('l1', 'a', 'b')] }), doc('b', { links: [link('l2', 'b', 'c')] }), doc('c')])
  assert.equal(wouldCreateCycle(s, 'c', 'a'), true)
  assert.equal(wouldCreateCycle(s, 'a', 'a'), true)
  assert.equal(wouldCreateCycle(s, 'a', 'c'), false)
  assert.deepEqual(addLink(s, link('l3', 'c', 'a')), { refused: 'cycle' })
  assert.ok('set' in addLink(s, link('l4', 'a', 'c')))
})

test('frozen and override links do not form dependency cycles', () => {
  const s = set([doc('a', { links: [link('l1', 'a', 'b')] }), doc('b')], [{ hash: 'f1', path: 'f1.mp4', profileId: 'p1' }])
  assert.equal(wouldCreateCycle(s, 'b', 'a', 'frozen'), false)
  const r = addLink(s, link('l2', 'b', 'a', { mode: 'frozen', frozenHash: 'f1' }))
  assert.ok('set' in r)
  assert.deepEqual(findCycles((r as { set: DocumentSet }).set), [])
})

test('cycles in files edited outside the app are reported', () => {
  const s = set([doc('a', { links: [link('l1', 'a', 'b')] }), doc('b', { links: [link('l2', 'b', 'a')] })])
  assert.equal(findCycles(s).length, 1)
  assert.ok(validateDocumentSet(s).some((i) => i.code === 'cycle'))
})

test('missing-link states', () => {
  const s = set([doc('a'), doc('b', { version: 3, availableVersions: [2, 3] })])
  assert.equal(linkStatus(s, link('l', 'a', 'zzz')), 'missing-document')
  assert.equal(linkStatus(s, link('l', 'a', 'b', { mode: 'pinned', pinnedVersion: 1 })), 'missing-version')
  assert.equal(linkStatus(s, link('l', 'a', 'b', { mode: 'pinned', pinnedVersion: 2 })), 'ok')
  assert.equal(linkStatus(s, link('l', 'a', 'b', { mode: 'frozen', frozenHash: 'nope' })), 'missing-frozen-asset')
  assert.equal(linkStatus(s, link('l', 'a', 'b', { mode: 'pinned' })), 'invalid')
  assert.equal(linkStatus(s, link('l', 'a', 'b', { mode: 'override' })), 'invalid')
})

test('profile and protected-storage rules', () => {
  const s = set([
    doc('a'),
    doc('other', { profileId: 'p2' }),
    doc('tpl', { profileId: 'p2', kind: 'preset-template', shared: true }),
    doc('secret', { protected: true }),
    doc('secretOwner', { protected: true })
  ], [{ hash: 'fp', path: 'x', profileId: 'p1', protected: true }])
  assert.equal(linkStatus(s, link('l', 'a', 'other')), 'profile-denied')
  assert.equal(linkStatus(s, link('l', 'a', 'tpl')), 'ok')
  assert.equal(linkStatus(s, link('l', 'a', 'secret')), 'protected-denied')
  assert.equal(linkStatus(s, link('l', 'secretOwner', 'secret')), 'ok')
  assert.equal(linkStatus(s, link('l', 'a', 'secret', { mode: 'frozen', frozenHash: 'fp' })), 'protected-denied')
})

test('cache keys follow live content, pinned version, frozen hash and derived settings', () => {
  const base = (bContent: string, extra: Partial<AssetLink> = {}): DocumentSet =>
    set([doc('a', { links: [link('l', 'a', 'b', extra)] }), doc('b', { contentHash: bContent })])
  assert.notEqual(cacheKey(base('x'), 'a', hash), cacheKey(base('y'), 'a', hash))
  const pin = { mode: 'pinned', pinnedVersion: 1 } as const
  assert.equal(cacheKey(base('x', pin), 'a', hash), cacheKey(base('y', pin), 'a', hash))
  const d = (v: string): Partial<AssetLink> => ({ derived: { kind: 'upscale', sourceHash: 's', modelId: 'm', modelVersion: v, settings: { scale: 2 }, reversible: true } })
  assert.notEqual(cacheKey(base('x', d('1')), 'a', hash), cacheKey(base('x', d('2')), 'a', hash))
  assert.equal(cacheKey(base('x', d('1')), 'a', hash), cacheKey(base('x', d('1')), 'a', hash))
})

test('undo stays inside the document that was edited', () => {
  assert.equal(undoOwner({ kind: 'link-add', owner: 'a', target: 'b' }), 'a')
  assert.equal(undoOwner({ kind: 'content', owner: 'a' }), 'a')
  assert.equal(undoOwner({ kind: 'target-content', owner: 'a', target: 'b' }), 'b')
})

test('live dependants go stale transitively; pinned and frozen do not', () => {
  const s = set([
    doc('a', { links: [link('l1', 'a', 'b')] }),
    doc('b', { links: [link('l2', 'b', 'c')] }),
    doc('c'),
    doc('d', { links: [link('l3', 'd', 'c', { mode: 'pinned', pinnedVersion: 1 })] })
  ])
  assert.deepEqual(staleDependants(s, 'c').sort(), ['a', 'b'])
})

test('standalone extraction and packaging carry hashes; relink matches by hash', () => {
  const derived = { kind: 'upscale', sourceHash: 'src1', modelId: 'm', reversible: true } as const
  const s = set(
    [doc('a', { links: [link('l1', 'a', 'b'), link('l2', 'a', 'b', { mode: 'frozen', frozenHash: 'f1' }), link('l3', 'a', 'b', { derived })] }), doc('b', { protected: true }), doc('z')],
    [{ hash: 'f1', path: 'f1.mp4', profileId: 'p1' }]
  )
  const one = extractStandalone(s, 'a') as DocumentSet
  assert.equal(one.documents.length, 1)
  assert.deepEqual(one.frozen.map((f) => f.hash), ['f1'])
  const m = packageManifest(s, 'a')
  assert.deepEqual(m.documents.sort(), ['a', 'b'])
  assert.deepEqual(m.assetHashes, ['f1', 'src1'])
  assert.deepEqual(m.protectedDocuments, ['b'])
  assert.deepEqual(relinkByHash('f1', [{ path: 'D:/x.mp4', hash: 'nope' }, { path: 'E:/moved.mp4', hash: 'f1' }]), { path: 'E:/moved.mp4' })
  assert.equal(relinkByHash('f1', []), undefined)
})

test('duplicate ids and unknown kinds are reported', () => {
  const s = set([doc('a'), doc('a'), doc('b', { kind: 'bogus' as never })])
  const codes = validateDocumentSet(s).map((i) => i.code)
  assert.ok(codes.includes('duplicate-document'))
  assert.ok(codes.includes('unknown-kind'))
})
