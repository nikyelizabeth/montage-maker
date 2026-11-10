import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  libraryDisplayName,
  nextLibraryAfterClose,
  normalizeKnownLibraries,
  removeKnownLibrary,
  upsertKnownLibrary
} from '../src/shared/knownLibraries'

const src = (p: string): string => readFileSync(p, 'utf8')

test('normalizeKnownLibraries seeds from the active folder only when upgrading (field absent)', () => {
  const seeded = normalizeKnownLibraries(undefined, 'D:\\Libs\\Main')
  assert.equal(seeded.length, 1)
  assert.equal(seeded[0]?.path, 'D:\\Libs\\Main')
  assert.equal(seeded[0]?.name, 'Main')
  assert.deepEqual(normalizeKnownLibraries([], 'D:\\Libs\\Main'), [])
})

test('upsertKnownLibrary remembers path, bumps lastOpened, keeps itemCount, dedupes by path', () => {
  const a = upsertKnownLibrary([], { path: 'C:\\A', itemCount: 3, at: '2026-01-01T00:00:00.000Z' })
  const b = upsertKnownLibrary(a, { path: 'C:\\A', at: '2026-02-01T00:00:00.000Z' })
  assert.equal(b.length, 1)
  assert.equal(b[0]?.itemCount, 3)
  assert.equal(b[0]?.lastOpened, '2026-02-01T00:00:00.000Z')
  const c = upsertKnownLibrary(b, { path: 'c:\\a', itemCount: 9, at: '2026-03-01T00:00:00.000Z' })
  assert.equal(c.length, 1)
  assert.equal(c[0]?.itemCount, 9)
})

test('close removes from the list and picks the next most recently opened', () => {
  const list = [
    { path: 'C:\\Old', name: 'Old', lastOpened: '2026-01-01T00:00:00.000Z', itemCount: 1 },
    { path: 'C:\\New', name: 'New', lastOpened: '2026-04-01T00:00:00.000Z', itemCount: 2 }
  ]
  assert.equal(nextLibraryAfterClose(list, 'C:\\New'), 'C:\\Old')
  assert.equal(nextLibraryAfterClose(list, 'C:\\Old'), 'C:\\New')
  assert.equal(nextLibraryAfterClose([{ path: 'C:\\Only', name: 'Only', lastOpened: '2026-01-01T00:00:00.000Z' }], 'C:\\Only'), null)
  assert.deepEqual(removeKnownLibrary(list, 'C:\\New').map((k) => k.path), ['C:\\Old'])
})

test('libraryDisplayName uses the folder leaf', () => {
  assert.equal(libraryDisplayName('D:\\Media\\Wedding'), 'Wedding')
  assert.equal(libraryDisplayName('D:/Media/Wedding/'), 'Wedding')
})

test('settings load keeps knownLibraries and settings:set does not let the renderer overwrite them', () => {
  assert.match(src('src/main/settings.ts'), /knownLibraries: normalizeKnownLibraries\(/)
  assert.match(src('src/main/index.ts'), /knownLibraries: settings\?\.knownLibraries/)
})

test('switching a library stops preparation then restarts it (chooseDir and switchLibrary)', () => {
  const main = src('src/main/index.ts')
  const switchBody = main.slice(main.indexOf('const switchLibrary = async'), main.indexOf("handle('library:switchTo'"))
  assert.match(switchBody, /stopPreparation\(\)/)
  assert.match(switchBody, /libraryDirChanged\(\)/)
  assert.match(switchBody, /kickPreparation\(\)/)
  assert.match(main, /handle\('library:chooseDir'[\s\S]*?await switchLibrary\(/)
  assert.match(main, /handle\('library:close'/)
  assert.match(main, /Files are never deleted/)
})

test('Library page header exposes the library switcher', () => {
  const view = src('src/renderer/src/components/LibraryView.tsx')
  assert.match(view, /function LibrarySwitcher/)
  assert.match(view, /ariaLabel="Library switcher"/)
  assert.match(view, /Close library/)
  assert.match(view, /files on disk are not deleted/i)
})
