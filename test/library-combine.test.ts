import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { readFileSync } from 'node:fs'
import { LibraryStore } from '../src/main/library/store'
import { folderOrder, runCombineInto, uniqueName } from '../src/main/library/combineCore'
import type { Asset, Folder } from '../src/shared/library'

const src = (p: string): string => readFileSync(p, 'utf8')

const asset = (id: string, file: string, extra: Partial<Asset> = {}): Asset => ({
  id,
  kind: 'image',
  storage: { type: 'reference', path: file },
  originalName: path.basename(file),
  size: 0,
  mtimeMs: 1,
  folderId: null,
  favorite: false,
  tags: [],
  importedAt: '2026-01-01T00:00:00.000Z',
  prep: 'ready',
  version: 1,
  origin: 'import',
  ...extra
})

async function withTwoLibs(fn: (a: LibraryStore, b: LibraryStore, media: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(path.join(tmpdir(), 'mm-combine-'))
  const media = path.join(root, 'media')
  await mkdir(media)
  try {
    const a = await LibraryStore.create(path.join(root, 'lib-a'))
    const b = await LibraryStore.create(path.join(root, 'lib-b'))
    await fn(a, b, media)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test('uniqueName renames on clash', () => {
  assert.equal(uniqueName(['Shots'], 'Shots'), 'Shots (2)')
  assert.equal(uniqueName(['Shots', 'Shots (2)'], 'Shots'), 'Shots (3)')
  assert.equal(uniqueName([], 'Shots'), 'Shots')
})

test('folderOrder parents before children', () => {
  const folders: Folder[] = [
    { id: 'c', name: 'c', parent: 'b', protection: 'none', domain: null, createdAt: '' },
    { id: 'a', name: 'a', parent: null, protection: 'none', domain: null, createdAt: '' },
    { id: 'b', name: 'b', parent: 'a', protection: 'none', domain: null, createdAt: '' }
  ]
  assert.deepEqual(
    folderOrder(folders).map((f) => f.id),
    ['a', 'b', 'c']
  )
})

test('combine copies folders, tags, favourites, smart collections; source unchanged; duplicates skipped', async () => {
  await withTwoLibs(async (srcLib, dstLib, media) => {
    const f1 = path.join(media, 'one.jpg')
    const f2 = path.join(media, 'two.jpg')
    const fDup = path.join(media, 'dup.jpg')
    await writeFile(f1, 'AAAA')
    await writeFile(f2, 'BBBB')
    await writeFile(fDup, 'AAAA')

    const srcIx = srcLib.index(null)!
    const folderId = LibraryStore.newId()
    srcIx.folders.push({ id: folderId, name: 'Shots', parent: null, protection: 'none', domain: null, createdAt: '2026-01-01T00:00:00.000Z' })
    const a1 = asset('a1', f1, { folderId, favorite: true, tags: ['wedding'], title: 'One' })
    a1.size = (await readFile(f1)).length
    const a2 = asset('a2', f2, { folderId, tags: ['b'], title: 'Two', favorite: true })
    a2.size = (await readFile(f2)).length
    const aDup = asset('adup', fDup, { title: 'Dup' })
    aDup.size = (await readFile(fDup)).length
    srcIx.assets.push(a1, a2, aDup)
    // Keepers names a2 (which is added) so the collection survives duplicate skips of a1/adup.
    srcIx.collections.push({ id: LibraryStore.newId(), name: 'Keepers', assetIds: ['a1', 'a2'], createdAt: '2026-01-01T00:00:00.000Z' })
    srcIx.smartCollections = [{ id: LibraryStore.newId(), name: 'Best', quality: 'best', createdAt: '2026-01-01T00:00:00.000Z' }]
    await srcLib.saveIndex(null)

    // Seed dest with a same-name folder and a duplicate of a1 by content (copy how).
    const dstIx = dstLib.index(null)!
    dstIx.folders.push({ id: LibraryStore.newId(), name: 'Shots', parent: null, protection: 'none', domain: null, createdAt: '2026-01-01T00:00:00.000Z' })
    const existing = asset('exist', f1, { title: 'Already' })
    existing.size = a1.size
    // Pre-hash so duplicate skip matches without re-reading after combine copies change nothing on source.
    const { hashFile } = await import('../src/main/library/copy')
    existing.sha256 = await hashFile(f1)
    a1.sha256 = existing.sha256
    aDup.sha256 = existing.sha256
    dstIx.assets.push(existing)
    await dstLib.saveIndex(null)

    const beforeSrc = JSON.stringify(srcLib.index(null))
    const report = await runCombineInto(srcLib, dstLib, 'copy', new AbortController().signal, () => {})
    assert.equal(JSON.stringify(srcLib.index(null)), beforeSrc, 'source unchanged')

    const after = dstLib.index(null)!
    assert.ok(after.folders.some((f) => f.name === 'Shots (2)'), 'folder renamed on clash')
    assert.equal(report.duplicates, 2, 'a1 and adup skipped as content duplicates of existing')
    assert.equal(report.addedIds.length, 1, 'only a2 added')
    const added = after.assets.find((a) => a.id === report.addedIds[0])
    assert.ok(added)
    assert.deepEqual(added!.tags, ['b'])
    assert.equal(added!.favorite, true)
    assert.equal(added!.storage.type, 'object')
    const keepers = after.collections.find((c) => c.name === 'Keepers')
    assert.ok(keepers)
    assert.deepEqual(keepers!.assetIds, [added!.id])
    assert.ok((after.smartCollections ?? []).some((s) => s.name === 'Best'))
    assert.equal(report.smartAdded, 1)
    assert.equal(report.foldersAdded, 1)
  })
})

test('combine cancel mid-way leaves destination consistent and source intact', async () => {
  await withTwoLibs(async (srcLib, dstLib, media) => {
    const files: string[] = []
    for (let i = 0; i < 5; i++) {
      const f = path.join(media, `n${i}.bin`)
      await writeFile(f, `payload-${i}-${'x'.repeat(100)}`)
      files.push(f)
    }
    const srcIx = srcLib.index(null)!
    for (let i = 0; i < files.length; i++) {
      const a = asset(`id${i}`, files[i]!)
      a.size = (await readFile(files[i]!)).length
      srcIx.assets.push(a)
    }
    await srcLib.saveIndex(null)
    const beforeSrc = JSON.stringify(srcLib.index(null))
    const beforeDstCount = dstLib.index(null)!.assets.length

    const ac = new AbortController()
    let seen = 0
    await assert.rejects(
      () =>
        runCombineInto(srcLib, dstLib, 'copy', ac.signal, (done) => {
          seen = done
          if (done >= 2) ac.abort()
        }),
      /Cancelled/
    )
    assert.ok(seen >= 2)
    assert.equal(JSON.stringify(srcLib.index(null)), beforeSrc)
    const afterCount = dstLib.index(null)!.assets.length
    assert.ok(afterCount >= beforeDstCount)
    assert.ok(afterCount < beforeDstCount + files.length, 'not all items committed after cancel')
  })
})

test('protected source is refused', async () => {
  await withTwoLibs(async (srcLib, dstLib) => {
    srcLib.manifest.domains.push({
      id: 'aabbccddeeff00112233445566778899',
      label: 'Protected',
      visibleName: false,
      record: {
        id: 'aabbccddeeff00112233445566778899',
        kind: 'folder',
        parent: null,
        wrap: { kdf: { N: 1024, r: 8, p: 1 }, salt: 'x', iv: 'x', tag: 'x', data: 'x' },
        createdAt: '',
        changedAt: ''
      }
    })
    await assert.rejects(() => runCombineInto(srcLib, dstLib, 'copy', new AbortController().signal, () => {}), /protected/i)
  })
})

test('wiring: combine IPC, job type, switcher Combine into, remove-added', () => {
  assert.match(src('src/main/index.ts'), /handle\('library:combine'/)
  assert.match(src('src/main/index.ts'), /handle\('library:combineRemoveAdded'/)
  assert.match(src('src/shared/jobs.ts'), /library-combine/)
  assert.match(src('src/renderer/src/components/LibraryView.tsx'), /Combine into/)
  assert.match(src('src/main/library/combine.ts'), /registerExternalJobs/)
  assert.match(src('src/main/library/combine.ts'), /defaultRemoveAdded/)
  assert.match(src('src/main/library/combineCore.ts'), /runCombineInto/)
})
