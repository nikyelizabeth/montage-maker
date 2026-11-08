import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LIBRARY_BANNER, assetDetails, breadcrumbs, emptyState, sourceBadge, statusBadges } from '../src/shared/libraryUi'
import type { AssetView, Folder } from '../src/shared/library'

const f = (id: string, name: string, parent: string | null): Folder => ({ id, name, parent, protection: 'inherit', domain: null, createdAt: '2026-01-01' }) as Folder

test('status badges: audio, offline and preparation, always with text', () => {
  const labels = (a: Parameters<typeof statusBadges>[0]): string[] => statusBadges(a).map((b) => b.label)
  assert.deepEqual(labels({ kind: 'video', hasAudio: true, missing: false, prep: 'ready' }), ['Audio'])
  assert.deepEqual(labels({ kind: 'video', hasAudio: false, missing: true, prep: 'queued' }), ['Offline', 'No audio', 'Preparing'])
  assert.deepEqual(labels({ kind: 'image', missing: false, prep: 'attention' }), ['Prep failed'])
})

test('source badge distinguishes linked, copied, encrypted', () => {
  const linked = sourceBadge({ storage: { type: 'reference', path: 'D:\\a.jpg' }, path: 'D:\\a.jpg', plainCopy: false })
  assert.equal(linked.label, 'Linked')
  assert.match(linked.tip, /D:\\a\.jpg/)
  assert.equal(sourceBadge({ storage: { type: 'object', object: 'o', encrypted: false }, path: 'x', plainCopy: false }).label, 'Copied')
  const enc = sourceBadge({ storage: { type: 'object', object: 'o', encrypted: true }, path: null, plainCopy: false })
  assert.equal(enc.label, 'Encrypted')
  assert.ok(!/\\/.test(enc.tip))
  assert.equal(sourceBadge({ storage: { type: 'object', object: 'o', encrypted: false }, path: 'x', plainCopy: true }).warn, true)
})

test('breadcrumbs follow the folder path', () => {
  const folders = [f('1', 'Holidays', null), f('2', 'Beach', '1')]
  assert.deepEqual(breadcrumbs(folders, { type: 'folder', id: '2', deep: false }).map((c) => c.label), ['Library', 'Holidays', 'Beach'])
  assert.deepEqual(breadcrumbs(folders, { type: 'all' }).map((c) => c.label), ['Library'])
  assert.deepEqual(breadcrumbs(folders, { type: 'favorites' }).map((c) => c.label), ['Library', 'Favourites'])
  assert.ok(LIBRARY_BANNER.includes('Project media only points here'))
})

test('empty states differ for empty Library, empty folder and no results', () => {
  const lib = emptyState({ totalAssets: 0, place: { type: 'all' }, filtered: false })
  const folder = emptyState({ totalAssets: 5, place: { type: 'folder', id: '1', deep: false }, filtered: false })
  const none = emptyState({ totalAssets: 5, place: { type: 'folder', id: '1', deep: false }, filtered: true })
  assert.equal(lib.title, 'Your Library is empty')
  assert.equal(folder.title, 'This folder is empty')
  assert.equal(none.title, 'No results')
  assert.equal(new Set([lib.title, folder.title, none.title]).size, 3)
})

test('details show the path only for linked files, never for encrypted copies', () => {
  const base = { originalName: 'a.jpg', tags: ['x', 'y'], plainCopy: false } as unknown as AssetView
  const linked = assetDetails({ ...base, storage: { type: 'reference', path: 'D:\\a.jpg' }, path: 'D:\\a.jpg' } as AssetView, ['Trip'], true)
  assert.ok(linked.some((r) => r.label === 'Path' && r.value === 'D:\\a.jpg'))
  assert.ok(linked.some((r) => r.label === 'Used' && /Trip/.test(r.value)))
  const enc = assetDetails({ ...base, storage: { type: 'object', object: 'o', encrypted: true }, path: null } as AssetView, [], false)
  assert.ok(!enc.some((r) => r.label === 'Path'))
  assert.ok(!/[A-Za-z]:\\/.test(JSON.stringify(enc)))
  const copied = assetDetails({ ...base, storage: { type: 'object', object: 'o', encrypted: false }, path: 'C:\\lib\\o' } as AssetView, [], false)
  assert.ok(!copied.some((r) => r.label === 'Path'))
})

test('breadcrumbs never reveal folders missing from the visible list (locked/hidden)', () => {
  // 'Secret' and its child are locked: the snapshot omits them, so only the visible chain can appear.
  const visible = [f('1', 'Holidays', null)]
  const crumbs = breadcrumbs(visible, { type: 'folder', id: 'secret-child', deep: true })
  assert.deepEqual(crumbs.map((c) => c.label), ['Library'])
  const text = JSON.stringify(crumbs)
  assert.ok(!/Secret/i.test(text))
})
