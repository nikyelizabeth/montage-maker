import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  SPACE_MARGIN,
  applyOp,
  emptyIndex,
  mergeIndexes,
  newManifest,
  organizeForEncrypted,
  organizeForMixed,
  planTransferOf,
  transferAction,
  type Asset,
  type DomainIndex,
  type Folder
} from '../src/shared/library'
import { decryptVerified, encryptVerified, hashEncrypted, reencryptVerified } from '../src/main/library/copy'
import { recoverJournal } from '../src/main/library/journal'

const asset = (id: string, extra: Partial<Asset> = {}): Asset => ({
  id,
  kind: 'video',
  storage: { type: 'reference', path: `C:\\m\\${id}.mp4` },
  originalName: `${id}.mp4`,
  size: 1000,
  mtimeMs: 1,
  folderId: null,
  favorite: false,
  tags: [],
  importedAt: '2026-04-01T00:00:00.000Z',
  prep: 'ready',
  version: 1,
  origin: 'import',
  ...extra
})
const enc = (id: string, extra: Partial<Asset> = {}): Asset => asset(id, { storage: { type: 'object', object: `ab/${id}`, encrypted: true }, ...extra })
const kept = (id: string, extra: Partial<Asset> = {}): Asset => asset(id, { storage: { type: 'object', object: `ab/${id}`, encrypted: false }, ...extra })
const folder = (id: string, parent: string | null, domain: string | null, protection: Folder['protection']): Folder => ({ id, name: id, parent, protection, domain, createdAt: '' })

test('transferAction: a move within one area only refiles; otherwise a new copy is written for the destination', () => {
  assert.equal(transferAction(asset('a'), null, null, 'move'), 'folder')
  assert.equal(transferAction(enc('a'), 'S', 'S', 'move'), 'folder')
  assert.equal(transferAction(asset('a'), null, null, 'copy'), 'copy')
  assert.equal(transferAction(kept('a'), null, null, 'copy'), 'copy')
  assert.equal(transferAction(asset('a'), null, 'S', 'move'), 'encrypt')
  assert.equal(transferAction(kept('a'), null, 'S', 'move'), 'encrypt')
  assert.equal(transferAction(enc('a'), 'S', 'P', 'move'), 'reencrypt')
  assert.equal(transferAction(enc('a'), 'S', 'S', 'copy'), 'reencrypt')
  assert.equal(transferAction(enc('a'), 'S', null, 'move'), 'decrypt')
  assert.equal(transferAction(enc('a'), 'P', null, 'copy'), 'decrypt')
})

test('planTransferOf explains the protection change, the space needed and weaker destinations', () => {
  const items = [
    { a: enc('s1', { size: 5000 }), domain: 'S' },
    { a: enc('p1', { size: 3000 }), domain: 'P' },
    { a: asset('u1', { size: 2000 }), domain: null }
  ]
  const toPlain = planTransferOf(items.slice(0, 2), null, 'move', 'S', 10 ** 12)
  assert.equal(toPlain.to, 'unencrypted')
  assert.deepEqual(toPlain.from.sort(), ['separate', 'shared'])
  assert.equal(toPlain.plainCopies, 2)
  assert.equal(toPlain.weaker, true)
  assert.equal(toPlain.bytes, 8000)
  assert.equal(toPlain.need, Math.ceil(8000 * 1.01) + SPACE_MARGIN)
  assert.equal(toPlain.short, false)

  const toShared = planTransferOf([items[1], items[2]], 'S', 'copy', 'S', 1000)
  assert.equal(toShared.to, 'shared')
  assert.equal(toShared.weaker, true, 'own password to shared password is weaker')
  assert.equal(toShared.otherPassword, true)
  assert.equal(toShared.references, 1, 'the unencrypted reference gets an encrypted copy')
  assert.equal(toShared.plainCopies, 0)
  assert.equal(toShared.short, true)

  const toSeparate = planTransferOf([items[0], items[2]], 'P', 'move', 'S', null)
  assert.equal(toSeparate.weaker, false)
  assert.equal(toSeparate.short, false, 'unknown free space does not refuse')

  const refile = planTransferOf([items[0]], 'S', 'move', 'S', 0)
  assert.equal(refile.sameArea, 1)
  assert.equal(refile.bytes, 0)
  assert.equal(refile.need, 0)
  assert.equal(refile.short, false)

  const missing = planTransferOf([{ a: asset('m', { missing: true }), domain: null }], 'S', 'move', 'S', null)
  assert.equal(missing.missing, 1)
})

test('mergeIndexes: an interrupted move shows once, from the entry it was moving to', () => {
  const plain: DomainIndex = { ...emptyIndex(null), assets: [asset('x', { title: 'old' })] }
  const shared: DomainIndex = { ...emptyIndex('S'), assets: [enc('x', { title: 'new', moving: { from: null } })] }
  for (const order of [
    [plain, shared],
    [shared, plain]
  ]) {
    const v = mergeIndexes(order, newManifest('mixed'), () => true)
    assert.equal(v.assets.length, 1)
    assert.equal(v.assets[0].title, 'new')
  }
})

test('organizeForEncrypted moves folders, collections, uses and recent items into the shared area', () => {
  const plain: DomainIndex = {
    ...emptyIndex(null),
    folders: [folder('A', null, null, 'none'), folder('B', 'A', null, 'inherit'), folder('S1', null, 'S', 'shared'), folder('P1', null, 'P', 'separate')],
    collections: [{ id: 'c1', name: 'c', assetIds: ['a'], createdAt: '' }],
    references: [{ path: 'C:\\p\\one.mmproj', name: 'one', assetIds: ['a'], seenAt: '' }],
    recent: [{ assetId: 'a', at: '2026-01-02' }]
  }
  const shared: DomainIndex = {
    ...emptyIndex('S'),
    folders: [folder('S1', null, 'S', 'shared')],
    references: [{ path: 'c:\\P\\ONE.mmproj', name: 'one', assetIds: ['b'], seenAt: '' }],
    recent: [{ assetId: 'b', at: '2026-01-03' }]
  }
  organizeForEncrypted(plain, shared, 'S')
  assert.deepEqual(plain.folders, [])
  assert.deepEqual(plain.collections, [])
  assert.deepEqual(plain.references, [])
  assert.deepEqual(plain.recent, [])
  const byId = new Map(shared.folders.map((f) => [f.id, f]))
  assert.equal(shared.folders.filter((f) => f.id === 'S1').length, 1, 'the neutral stub is dropped')
  assert.deepEqual([byId.get('A')?.domain, byId.get('A')?.protection], ['S', 'shared'])
  assert.deepEqual([byId.get('B')?.domain, byId.get('B')?.protection], ['S', 'inherit'])
  assert.deepEqual([byId.get('P1')?.domain, byId.get('P1')?.protection], ['P', 'separate'], 'own-password stubs keep their area')
  assert.equal(shared.collections.length, 1)
  assert.equal(shared.references.length, 1)
  assert.deepEqual(shared.references[0].assetIds.sort(), ['a', 'b'])
  assert.deepEqual(
    shared.recent.map((r) => r.assetId),
    ['b', 'a']
  )
})

test('organizeForMixed decrypts nothing: loose items get an encrypted folder and top-level folders get neutral stubs', () => {
  const shared: DomainIndex = {
    ...emptyIndex('S'),
    folders: [folder('A', null, 'S', 'shared'), folder('B', 'A', 'S', 'inherit'), folder('P1', null, 'P', 'separate')],
    assets: [enc('loose'), enc('inA', { folderId: 'A' })]
  }
  // Folders made by early versions have no `parent` key at all.
  const old = folder('OLD', null, 'S', 'shared') as Partial<Folder>
  delete old.parent
  shared.folders.push(old as Folder)
  const plain = emptyIndex(null)
  let n = 0
  organizeForMixed(shared, plain, 'S', () => `Protected folder ${++n}`, () => 'NEW')
  const loose = shared.assets.find((a) => a.id === 'loose')
  assert.equal(loose?.folderId, 'NEW')
  assert.equal(shared.assets.find((a) => a.id === 'inA')?.folderId, 'A')
  const made = shared.folders.find((f) => f.id === 'NEW')
  assert.deepEqual([made?.domain, made?.protection, made?.parent], ['S', 'shared', null])
  const stubs = new Map(plain.folders.map((f) => [f.id, f]))
  assert.equal(stubs.get('A')?.name.startsWith('Protected folder'), true, 'shared folder names stay encrypted')
  assert.equal(stubs.get('NEW')?.name.startsWith('Protected folder'), true)
  assert.equal(stubs.get('OLD')?.name.startsWith('Protected folder'), true)
  assert.equal(stubs.has('B'), false)
  assert.equal(stubs.get('P1')?.domain, 'P')
  assert.equal(shared.folders.some((f) => f.id === 'P1'), false, 'own-password stubs move to the unencrypted index')
  assert.equal(plain.assets.length, 0)
  // The mixed view shows the shared folders under their real names.
  const v = mergeIndexes([plain, shared], newManifest('mixed'), () => true)
  assert.equal(v.folders.find((f) => f.id === 'A')?.name, 'A')
})

test('applyOp with an encrypted root files new top-level folders in the shared area and refuses unencrypted moves', () => {
  const plain = emptyIndex(null)
  const shared: DomainIndex = { ...emptyIndex('S'), folders: [folder('A', null, 'S', 'shared')], assets: [enc('a', { folderId: 'A' })] }
  const all = [plain, shared]
  const r = applyOp(all, { op: 'createFolder', name: 'Top', parent: null }, () => 'T', '', 'S')
  assert.equal(r.error, undefined)
  const t = shared.folders.find((f) => f.id === 'T')
  assert.deepEqual([t?.domain, t?.protection], ['S', 'shared'])
  assert.equal(plain.folders.length, 0)
  assert.equal(applyOp(all, { op: 'moveAssets', ids: ['a'], folderId: null }, () => 'x', '', 'S').error, undefined)
  assert.equal(shared.assets[0].folderId, null)
  // Without the encrypted root the top level is unencrypted: moving there is a protection change.
  shared.assets[0].folderId = 'A'
  assert.ok(applyOp(all, { op: 'moveAssets', ids: ['a'], folderId: null }, () => 'x').error)
})

test('an interrupted transfer is cleaned up without offering to import its source again', () => {
  const j = {
    pending: [
      { object: 'ab/t1', source: 'C:\\lib\\objects\\cd\\enc', folderId: 'F', transfer: true },
      { object: 'ab/i1', source: 'C:\\m\\new.mp4', folderId: 'F' },
      { object: 'ab/done', source: 'C:\\lib\\objects\\ef\\enc', folderId: 'F', transfer: true }
    ],
    interrupted: []
  }
  const r = recoverJournal(j, new Set(['ab/done']))
  assert.deepEqual(r.orphans.sort(), ['ab/i1', 'ab/t1'])
  assert.deepEqual(r.journal.interrupted, [{ source: 'C:\\m\\new.mp4', folderId: 'F' }])
  assert.deepEqual(r.journal.pending, [])
})

const KEY_A = randomBytes(32)
const KEY_B = randomBytes(32)
const DOM_A = randomBytes(16).toString('hex')
const DOM_B = randomBytes(16).toString('hex')
const keyFor = (d: Buffer): Buffer | null => (d.toString('hex') === DOM_A ? KEY_A : d.toString('hex') === DOM_B ? KEY_B : null)

test('reencryptVerified and decryptVerified round-trip and leave the source in place', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-transfer-'))
  try {
    const marker = Buffer.from('PLAINTEXT-MARKER-transfer')
    const plain = Buffer.concat([marker, randomBytes(2 * 1024 * 1024 + 77), marker])
    const want = createHash('sha256').update(plain).digest('hex')
    const src = path.join(dir, 'src.bin')
    await writeFile(src, plain)
    const a = path.join(dir, 'a', 'obj')
    await encryptVerified(src, a, KEY_A, DOM_A, keyFor)
    const encA = await readFile(a)

    const b = path.join(dir, 'b', 'obj')
    let bytes = 0
    const r = await reencryptVerified(a, b, KEY_B, DOM_B, keyFor, { onBytes: (n) => (bytes += n) })
    assert.equal(r.sha256, want)
    assert.equal(r.size, plain.length)
    assert.equal(bytes, plain.length)
    assert.equal((await readFile(b)).includes(marker), false)
    assert.equal(await hashEncrypted(b, keyFor), want)
    await assert.rejects(hashEncrypted(b, (d) => (d.toString('hex') === DOM_A ? KEY_A : null)), 'the old password no longer opens the new copy')
    assert.deepEqual(await readFile(a), encA, 'the source copy is untouched')

    const out = path.join(dir, 'plain', 'out.bin')
    const d = await decryptVerified(b, out, keyFor)
    assert.equal(d.sha256, want)
    assert.deepEqual(await readFile(out), plain)
    await assert.rejects(stat(`${out}.part`))
    await assert.rejects(stat(`${b}.part`))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('a stopped decrypt or re-encrypt leaves no partial file', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-transfer-'))
  try {
    const src = path.join(dir, 's')
    await writeFile(src, randomBytes(6 * 1024 * 1024))
    const a = path.join(dir, 'a')
    await encryptVerified(src, a, KEY_A, DOM_A, keyFor)
    for (const run of [
      (signal: AbortSignal) => decryptVerified(a, path.join(dir, 'out'), keyFor, { signal }),
      (signal: AbortSignal) => reencryptVerified(a, path.join(dir, 'out'), KEY_B, DOM_B, keyFor, { signal })
    ]) {
      const ac = new AbortController()
      ac.abort()
      await assert.rejects(run(ac.signal))
      await assert.rejects(stat(path.join(dir, 'out')))
      await assert.rejects(stat(path.join(dir, 'out.part')))
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
