import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  DEFAULT_QUERY,
  applyOp,
  emptyIndex,
  groupAssets,
  groupByMonth,
  queryAssets,
  recordUse,
  sortAssets,
  usesOf,
  type Asset,
  type DomainIndex,
  type Folder
} from '../src/shared/library'
import { displayTitle, matchesWords, setLibraryTitles } from '../src/shared/titles'
import { copyVerified, hashFile } from '../src/main/library/copy'

let n = 0
const newId = (): string => `id${++n}`

const asset = (id: string, extra: Partial<Asset> = {}): Asset => ({
  id,
  kind: 'video',
  storage: { type: 'reference', path: `C:\\m\\${id}.mp4` },
  originalName: `${id}.mp4`,
  size: 100,
  mtimeMs: Date.parse('2026-03-05T00:00:00Z'),
  folderId: null,
  favorite: false,
  tags: [],
  importedAt: '2026-04-01T00:00:00.000Z',
  prep: 'ready',
  version: 1,
  origin: 'import',
  ...extra
})

const folder = (id: string, parent: string | null, domain: string | null, protection: Folder['protection'] = parent ? 'inherit' : 'none'): Folder => ({ id, name: id, parent, protection, domain, createdAt: '' })

function setup(): { plain: DomainIndex; sec: DomainIndex; all: DomainIndex[] } {
  const plain: DomainIndex = { ...emptyIndex(null), folders: [folder('A', null, null), folder('B', 'A', null), folder('S', null, 'D', 'shared')], assets: [asset('a1', { folderId: 'A' }), asset('a2')] }
  const sec: DomainIndex = { ...emptyIndex('D'), folders: [folder('S', null, 'D', 'shared'), folder('S1', 'S', 'D')], assets: [asset('x1', { folderId: 'S1' })] }
  return { plain, sec, all: [plain, sec] }
}

test('folders: create, rename, move without cycles, and only empty ones are removed', () => {
  const { plain, all } = setup()
  const c = applyOp(all, { op: 'createFolder', name: '  New   one ', parent: 'B' }, newId)
  assert.deepEqual(c.changed, [null])
  const created = plain.folders.find((f) => f.id === c.created)!
  assert.equal(created.name, 'New one')
  assert.equal(created.protection, 'inherit')
  assert.equal(applyOp(all, { op: 'createFolder', name: ' ', parent: null }, newId).error, 'Give the folder a name.')
  assert.match(applyOp(all, { op: 'moveFolder', id: 'A', parent: c.created! }, newId).error!, /inside itself/)
  assert.equal(applyOp(all, { op: 'moveFolder', id: 'B', parent: null }, newId).error, undefined)
  assert.equal(plain.folders.find((f) => f.id === 'B')!.parent, null)
  assert.match(applyOp(all, { op: 'deleteFolder', id: 'A' }, newId).error!, /not empty/)
  assert.match(applyOp(all, { op: 'deleteFolder', id: 'S' }, newId).error!, /protection/)
  assert.equal(applyOp(all, { op: 'deleteFolder', id: c.created! }, newId).error, undefined)
  // The protected folder's real name is only in its own (encrypted) index; the outside entry keeps its label.
  assert.deepEqual(applyOp(all, { op: 'renameFolder', id: 'S', name: 'Visible' }, newId).changed, ['D'])
  assert.equal(plain.folders.find((f) => f.id === 'S')!.name, 'S')
})

test('a subfolder of a protected folder is created in that area’s index', () => {
  const { sec, all } = setup()
  const r = applyOp(all, { op: 'createFolder', name: 'Inner', parent: 'S1' }, newId)
  assert.deepEqual(r.changed, ['D'])
  assert.ok(sec.folders.some((f) => f.id === r.created && f.domain === 'D'))
  assert.match(applyOp([setup().plain], { op: 'createFolder', name: 'x', parent: 'S1' }, newId).error!, /locked/)
})

test('moves between differently protected places are refused here', () => {
  const { all } = setup()
  assert.match(applyOp(all, { op: 'moveAssets', ids: ['a1'], folderId: 'S1' }, newId).error!, /protected differently/)
  assert.match(applyOp(all, { op: 'moveAssets', ids: ['x1'], folderId: null }, newId).error!, /protected differently/)
  assert.match(applyOp(all, { op: 'moveFolder', id: 'B', parent: 'S1' }, newId).error!, /protected differently/)
  assert.equal(applyOp(all, { op: 'moveAssets', ids: ['a2'], folderId: 'B' }, newId).error, undefined)
})

test('titles, favourites and tags', () => {
  const { plain, all } = setup()
  applyOp(all, { op: 'setTitle', ids: ['a1'], title: ' Beach  day ' }, newId)
  assert.equal(plain.assets[0].title, 'Beach day')
  applyOp(all, { op: 'setTitle', ids: ['a1'], title: 'a1.mp4' }, newId)
  assert.equal(plain.assets[0].title, undefined, 'the file name again clears the title')
  applyOp(all, { op: 'setFavorite', ids: ['a1', 'x1'], favorite: true }, newId)
  assert.ok(plain.assets[0].favorite && all[1].assets[0].favorite)
  applyOp(all, { op: 'addTags', ids: ['a1'], tags: ['Summer', ' summer ', 'family'] }, newId)
  assert.deepEqual(plain.assets[0].tags, ['summer', 'family'])
  applyOp(all, { op: 'removeTags', ids: ['a1'], tags: ['SUMMER'] }, newId)
  assert.deepEqual(plain.assets[0].tags, ['family'])
})

test('collections only reference items; removal cleans collections and recent items but keeps originals', () => {
  const { plain, all } = setup()
  const c = applyOp(all, { op: 'createCollection', name: 'Best', assetIds: ['a1', 'x1', 'a1'] }, newId)
  const col = plain.collections.find((x) => x.id === c.created)!
  assert.deepEqual(col.assetIds, ['a1', 'x1'])
  applyOp(all, { op: 'addToCollection', id: col.id, assetIds: ['a2'] }, newId)
  applyOp(all, { op: 'removeFromCollection', id: col.id, assetIds: ['a1'] }, newId)
  assert.deepEqual(col.assetIds, ['x1', 'a2'])
  assert.equal(plain.assets.length, 2, 'leaving a collection keeps the asset')
  applyOp(all, { op: 'touch', ids: ['a2', 'x1'] }, newId, '2026-05-01T00:00:00Z')
  const r = applyOp(all, { op: 'remove', ids: ['a2', 'x1'] }, newId)
  assert.deepEqual(r.removed.map((a) => a.id).sort(), ['a2', 'x1'])
  assert.deepEqual(col.assetIds, [])
  assert.deepEqual([...plain.recent, ...all[1].recent], [])
  assert.deepEqual(r.changed.sort(), ['D', null].sort())
  applyOp(all, { op: 'deleteCollection', id: col.id }, newId)
  assert.equal(plain.collections.length, 0)
})

test('project uses are kept per area and replaced on each save', () => {
  const { plain, sec, all } = setup()
  const changed = recordUse(all, { path: 'C:\\p\\Trip.montage.json', name: 'Trip', assetIds: ['a1', 'x1', 'unknown'] })
  assert.deepEqual(changed.sort(), ['D', null].sort())
  assert.deepEqual(plain.references[0].assetIds, ['a1'])
  assert.deepEqual(sec.references[0].assetIds, ['x1'])
  assert.deepEqual(recordUse(all, { path: 'c:\\P\\trip.montage.json', name: 'Trip', assetIds: ['a1', 'x1'] }), [], 'same uses: nothing to save')
  recordUse(all, { path: 'C:\\p\\Trip.montage.json', name: 'Trip', assetIds: ['a1'] })
  assert.equal(sec.references.length, 0)
  recordUse(all, { path: 'C:\\p\\Other.json', name: 'Other', assetIds: ['a1'] })
  const uses = usesOf({ references: [...plain.references, ...sec.references] }, ['a1'])
  assert.deepEqual(uses.map((u) => u.name).sort(), ['Other', 'Trip'])
})

test('an encrypted project is only recorded in encrypted indexes', () => {
  const { plain, sec, all } = setup()
  recordUse(all, { path: 'C:\\p\\Secret.json', name: 'Secret', assetIds: ['a1'] })
  assert.equal(plain.references.length, 1)
  recordUse(all, { path: 'C:\\p\\Secret.json', name: 'Secret', assetIds: ['a1', 'x1'], protectedOnly: true })
  assert.equal(plain.references.length, 0, 'an earlier plain entry for that path is dropped')
  assert.deepEqual(sec.references[0].assetIds, ['x1'])
})

test('Finished exports counts real job outputs only, not Browser downloads or imports', () => {
  const assets = [asset('i', { origin: 'import' }), asset('dl', { origin: 'download' }), asset('x', { origin: 'export' }), asset('c', { origin: 'convert' }), asset('s', { origin: 'split' })]
  const view = { assets, folders: [], collections: [], recent: [] }
  assert.deepEqual(queryAssets(view, { ...DEFAULT_QUERY, place: { type: 'exports' }, sort: 'name', desc: false }).map((a) => a.id).sort(), ['c', 's', 'x'])
})

test('queries: places, search over titles, names and tags, filters and sorting', () => {
  const assets = [
    asset('v1', { title: 'Sunset', folderId: 'A', duration: 30, size: 300, tags: ['beach'] }),
    asset('p1', { kind: 'image', folderId: 'B', favorite: true, size: 50, captureDate: '2025-01-02T00:00:00Z' }),
    asset('e1', { origin: 'export', size: 900, missing: true }),
    asset('d1', { sha256: 'h', prep: 'queued' }),
    asset('d2', { sha256: 'h', storage: { type: 'object', object: 'x', encrypted: true } })
  ]
  const view = { assets, folders: [folder('A', null, null), folder('B', 'A', null)], collections: [{ id: 'c', name: 'c', assetIds: ['p1', 'gone'], createdAt: '' }], recent: [{ assetId: 'e1', at: '2' }, { assetId: 'v1', at: '1' }] }
  const ids = (q: Partial<typeof DEFAULT_QUERY>): string[] => queryAssets(view, { ...DEFAULT_QUERY, ...q }).map((a) => a.id)
  assert.deepEqual(ids({ place: { type: 'folder', id: 'A', deep: true }, sort: 'name', desc: false }), ['p1', 'v1'])
  assert.deepEqual(ids({ place: { type: 'folder', id: 'A', deep: false } }), ['v1'])
  assert.deepEqual(ids({ place: { type: 'favorites' } }), ['p1'])
  assert.deepEqual(ids({ place: { type: 'exports' } }), ['e1'])
  assert.deepEqual(ids({ place: { type: 'collection', id: 'c' } }), ['p1'])
  assert.deepEqual(ids({ place: { type: 'recent' } }), ['e1', 'v1'])
  assert.deepEqual(ids({ words: 'sun' }), ['v1'])
  assert.deepEqual(ids({ words: 'BEACH' }), ['v1'])
  assert.deepEqual(ids({ words: 'p1.mp4' }), ['p1'])
  assert.deepEqual(ids({ kinds: ['image'] }), ['p1'])
  assert.deepEqual(ids({ status: 'missing' }), ['e1'])
  assert.deepEqual(ids({ status: 'pending' }), ['d1'])
  assert.deepEqual(ids({ status: 'duplicates', sort: 'name', desc: false }), ['d1', 'd2'])
  assert.deepEqual(ids({ protection: 'protected' }), ['d2'])
  assert.deepEqual(ids({ sort: 'size', desc: true }).slice(0, 2), ['e1', 'v1'])
  assert.deepEqual(ids({ sort: 'title', desc: false })[0], 'd1')
  assert.equal(sortAssets(assets, 'captured', false)[0].id, 'p1', 'capture date first, file date otherwise')
})

test('month groups follow the sorted order', () => {
  const list = [asset('a', { importedAt: '2026-04-20T10:00:00Z' }), asset('b', { importedAt: '2026-04-02T10:00:00Z' }), asset('c', { importedAt: '2026-02-10T10:00:00Z' })]
  const g = groupByMonth(list, 'imported')
  assert.deepEqual(g.map((x) => x.items.map((a) => a.id)), [['a', 'b'], ['c']])
})

test('sort by favourites and recently used; group by type, folder, favourites and tag', () => {
  const fs = [folder('A', null, null), folder('B', 'A', null)]
  const list = [
    asset('v1', { folderId: 'B', tags: ['zoo', 'art'], favorite: true }),
    asset('i1', { kind: 'image', folderId: 'A' }),
    asset('s1', { kind: 'audio' }),
    asset('v2', { tags: ['beach'] })
  ]
  const recent = [{ assetId: 'v2', at: '3' }, { assetId: 'i1', at: '2' }]
  assert.deepEqual(sortAssets(list, 'recent', true, recent).map((a) => a.id).slice(0, 2), ['v2', 'i1'], 'most recent first; never-used after')
  assert.deepEqual(sortAssets(list, 'recent', false, recent).map((a) => a.id).slice(-2), ['i1', 'v2'])
  assert.equal(sortAssets(list, 'favorite', true)[0].id, 'v1')
  const ids = (by: 'type' | 'folder' | 'favorites' | 'tag'): string[][] => groupAssets(list, by, fs).map((g) => g.items.map((a) => a.id))
  assert.deepEqual(groupAssets(list, 'type', fs).map((g) => g.label), ['Videos', 'Photos', 'Sounds'])
  assert.deepEqual(ids('type'), [['v1', 'v2'], ['i1'], ['s1']])
  assert.deepEqual(groupAssets(list, 'folder', fs).map((g) => g.label), ['A', 'A / B', 'Not in a folder'])
  assert.deepEqual(groupAssets(list, 'favorites', fs).map((g) => g.label), ['Favourites', 'Other items'])
  assert.deepEqual(groupAssets(list, 'tag', fs).map((g) => g.label), ['art', 'beach', 'Untagged'], 'first tag alphabetically; untagged last')
  assert.equal(ids('tag').flat().length, list.length, 'every item appears exactly once')
})

test('a project title wins over the Library title, which wins over the file name', () => {
  setLibraryTitles((id) => (id === 'L1' ? 'Library title' : undefined))
  try {
    assert.equal(displayTitle({ name: 'f.mp4', assetId: 'L1' }), 'Library title')
    assert.equal(displayTitle({ name: 'f.mp4', title: 'Mine', assetId: 'L1' }), 'Mine')
    assert.equal(displayTitle({ name: 'f.mp4', assetId: 'L1' }, { title: 'Clip' }), 'Clip')
    assert.equal(displayTitle({ name: 'f.mp4', assetId: 'other' }), 'f.mp4')
    assert.equal(displayTitle({ name: 'f.mp4' }), 'f.mp4')
    assert.ok(matchesWords(['library'], { name: 'f.mp4', assetId: 'L1' }))
  } finally {
    setLibraryTitles(() => undefined)
  }
})

test('verified copies: same bytes and hash, the source untouched, nothing left after a cancel', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mmcopy-'))
  try {
    const src = path.join(dir, 'src.bin')
    const data = randomBytes(3 * 1024 * 1024 + 17)
    await writeFile(src, data)
    const before = await stat(src)
    let seen = 0
    const r = await copyVerified(src, path.join(dir, 'objects', 'ab', 'abc.bin'), { onBytes: (b) => (seen += b) })
    assert.equal(r.size, data.length)
    assert.equal(seen, data.length)
    assert.equal(r.sha256, createHash('sha256').update(data).digest('hex'))
    assert.equal(await hashFile(src), r.sha256)
    assert.deepEqual(await readFile(path.join(dir, 'objects', 'ab', 'abc.bin')), data)
    const after = await stat(src)
    assert.equal(after.mtimeMs, before.mtimeMs)

    const ac = new AbortController()
    ac.abort()
    await assert.rejects(copyVerified(src, path.join(dir, 'objects', 'ab', 'cancel.bin'), { signal: ac.signal }))
    assert.deepEqual((await readdir(path.join(dir, 'objects', 'ab'))).sort(), ['abc.bin'])
    await assert.rejects(copyVerified(path.join(dir, 'missing.bin'), path.join(dir, 'x.bin')))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
