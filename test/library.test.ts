import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  LIBRARY_VERSION,
  effectiveProtection,
  emptyIndex,
  mergeIndexes,
  migrateIndex,
  migrateManifest,
  newManifest,
  protectionProblem,
  protectionState,
  type Asset,
  type DomainIndex,
  type Folder
} from '../src/shared/library'
import { LibraryStore } from '../src/main/library/store'
import { Keyring } from '../src/main/keyring'

const folder = (id: string, parent: string | null, protection: Folder['protection'], domain: string | null): Folder => ({
  id,
  name: id,
  parent,
  protection,
  domain,
  createdAt: '2026-01-01T00:00:00.000Z'
})

const asset = (id: string, folderId: string | null, extra: Partial<Asset> = {}): Asset => ({
  id,
  kind: 'video',
  storage: { type: 'reference', path: `C:\\media\\${id}.mp4` },
  originalName: `${id}.mp4`,
  size: 10,
  mtimeMs: 1,
  folderId,
  favorite: false,
  tags: [],
  importedAt: '2026-01-01T00:00:00.000Z',
  prep: 'ready',
  version: 1,
  origin: 'import',
  ...extra
})

test('inherit resolves to the nearest explicit protection, then the Library mode', () => {
  const fs = [folder('a', null, 'shared', 'S'), folder('b', 'a', 'inherit', 'S'), folder('c', 'b', 'separate', 'C'), folder('d', 'c', 'inherit', 'C'), folder('p', null, 'inherit', null)]
  assert.equal(effectiveProtection('b', fs, 'mixed'), 'shared')
  assert.equal(effectiveProtection('d', fs, 'mixed'), 'separate')
  assert.equal(effectiveProtection('p', fs, 'mixed'), 'none')
  assert.equal(effectiveProtection('p', fs, 'encrypted'), 'shared')
  assert.equal(effectiveProtection(null, fs, 'plain'), 'none')
})

test('a child can never be weaker than its parent', () => {
  assert.match(protectionProblem('shared', 'none', 'mixed')!, /must be encrypted/)
  assert.match(protectionProblem('separate', 'none', 'mixed')!, /must be encrypted/)
  assert.match(protectionProblem('separate', 'shared', 'mixed')!, /not the shared one/)
  assert.match(protectionProblem('none', 'none', 'encrypted')!, /stays encrypted/)
  assert.equal(protectionProblem('shared', 'separate', 'mixed'), null)
  assert.equal(protectionProblem('none', 'shared', 'mixed'), null)
  assert.equal(protectionProblem('shared', 'inherit', 'encrypted'), null)
})

test('locked areas contribute nothing to All media, favourites, recent items or collections', () => {
  const manifest = { ...newManifest('mixed'), domains: [{ id: 'S', label: 'Protected folder 1', visibleName: false, record: {} as never }] }
  const plain: DomainIndex = {
    ...emptyIndex(null),
    folders: [folder('pub', null, 'none', null), folder('sec', null, 'shared', 'S')],
    assets: [asset('a1', 'pub', { favorite: true })],
    collections: [{ id: 'c', name: 'Mixed', assetIds: ['a1', 'x1'], createdAt: '' }],
    recent: [{ assetId: 'a1', at: '2026-01-02' }]
  }
  const secret: DomainIndex = {
    ...emptyIndex('S'),
    folders: [folder('sec', null, 'shared', 'S'), folder('inner', 'sec', 'inherit', 'S')],
    assets: [asset('x1', 'inner', { favorite: true, title: 'private title' })],
    recent: [{ assetId: 'x1', at: '2026-01-03' }]
  }
  const locked = mergeIndexes([plain], manifest, () => false)
  assert.deepEqual(locked.assets.map((a) => a.id), ['a1'])
  assert.deepEqual(locked.collections[0].assetIds, ['a1'])
  assert.deepEqual(locked.recent.map((r) => r.assetId), ['a1'])
  assert.deepEqual(locked.locked, [{ id: 'S', label: 'Protected folder 1', folderId: 'sec' }])
  assert.ok(!JSON.stringify(locked).includes('private title'))
  assert.ok(!locked.folders.some((f) => f.id === 'inner'))

  const open = mergeIndexes([plain, secret], manifest, () => true)
  assert.deepEqual(open.assets.map((a) => a.id).sort(), ['a1', 'x1'])
  assert.deepEqual(open.collections[0].assetIds, ['a1', 'x1'])
  assert.deepEqual(open.recent.map((r) => r.assetId), ['x1', 'a1'])
  assert.deepEqual(open.locked, [])
})

test('protection states', () => {
  const fs = [folder('pub', null, 'none', null), folder('s', null, 'shared', 'S'), folder('si', 's', 'inherit', 'S'), folder('own', 's', 'separate', 'O')]
  const open = new Set(['S'])
  const st = (id: string): string => protectionState(fs.find((f) => f.id === id)!, fs, 'mixed', (d) => open.has(d))
  assert.equal(st('pub'), 'unencrypted')
  assert.equal(st('s'), 'unlocked')
  assert.equal(st('si'), 'inherited')
  assert.equal(st('own'), 'needsPassword')
  open.clear()
  assert.equal(st('s'), 'locked')
})

test('migrations only add what is missing and refuse newer files', () => {
  const old = { version: 0, mode: 'mixed', domains: [{ id: 'S' }], extra: 'kept' }
  const { manifest, changed } = migrateManifest(old)
  assert.equal(changed, true)
  assert.equal(manifest.version, LIBRARY_VERSION)
  assert.equal(manifest.mode, 'mixed')
  assert.equal(manifest.strict, false)
  assert.equal((manifest as unknown as { extra: string }).extra, 'kept')
  assert.equal(manifest.domains.length, 1)
  assert.equal(migrateManifest(manifest).changed, false)
  assert.throws(() => migrateManifest({ version: LIBRARY_VERSION + 1 }), /newer version/)

  const ix = migrateIndex({ version: 0, assets: [{ id: 'a', originalName: 'a.mp4', favorite: true }] }, null)
  assert.equal(ix.changed, true)
  assert.deepEqual(ix.index.folders, [])
  assert.equal(ix.index.assets[0].favorite, true)
  assert.equal(ix.index.assets[0].prep, 'queued')
  assert.equal(ix.index.assets[0].version, 1)
  assert.throws(() => migrateIndex({ version: 99 }, null), /newer version/)
})

test('the store keeps protected indexes encrypted and opaque, and backs up before migrating', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'mmlib-'))
  try {
    const k = new Keyring()
    k.setKdf({ N: 1024, r: 8, p: 1 })
    const store = await LibraryStore.create(root, 'mixed')
    await assert.rejects(LibraryStore.create(root), /already exists/)
    const { record } = await k.create('library', 'pw')
    store.manifest.sharedDomain = record.id
    store.manifest.domains.push({ id: record.id, label: 'Protected folder 1', visibleName: false, record })
    await store.saveManifest()
    store.index(null)!.folders.push(folder('sec', null, 'shared', record.id))
    await store.saveIndex(null)
    const keyFor = (d: string): Buffer | null => k.keyFor(d)
    const ix = await store.loadIndex(record.id, keyFor)
    ix.folders.push(folder('sec', null, 'shared', record.id))
    ix.assets.push(asset('x1', 'sec', { originalName: 'holiday-secret.mp4', title: 'Private title', storage: { type: 'object', object: LibraryStore.newObjectName(), encrypted: true } }))
    await store.saveIndex(record.id, keyFor)

    const files = await readdir(root)
    const enc = files.find((f) => f.startsWith('index-') && f.endsWith('.bin'))!
    const raw = await readFile(path.join(root, enc))
    assert.ok(!raw.includes('holiday-secret'))
    assert.ok(!raw.includes('Private title'))
    assert.ok(!(await readFile(path.join(root, 'library.json'), 'utf8')).includes('holiday'))
    assert.match(LibraryStore.newObjectName(), /^[0-9a-f]{32}$/)

    k.lockAll()
    const again = await LibraryStore.open(root)
    await assert.rejects(again.loadIndex(record.id, keyFor), /locked/)
    assert.deepEqual(again.view((d) => k.isUnlocked(d)).assets, [])
    assert.ok(await k.unlock(record, 'pw'))
    await again.loadIndex(record.id, keyFor)
    assert.deepEqual(again.view((d) => k.isUnlocked(d)).assets.map((a) => a.title), ['Private title'])

    const m = JSON.parse(await readFile(path.join(root, 'library.json'), 'utf8'))
    delete m.strict
    m.version = 0
    await writeFile(path.join(root, 'library.json'), JSON.stringify(m))
    const upgraded = await LibraryStore.open(root)
    assert.equal(upgraded.manifest.strict, false)
    const backups = await readdir(path.join(root, 'backups'))
    assert.equal(backups.length, 1)
    assert.ok(backups[0].endsWith('library.json'))
    assert.equal(JSON.parse(await readFile(path.join(root, 'backups', backups[0]), 'utf8')).version, 0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
