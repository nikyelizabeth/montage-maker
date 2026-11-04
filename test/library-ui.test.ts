import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LIBRARY_BANNER, breadcrumbs, sourceBadge } from '../src/shared/libraryUi'
import type { Folder } from '../src/shared/library'

const f = (id: string, name: string, parent: string | null): Folder => ({ id, name, parent, protection: 'inherit', domain: null, createdAt: '2026-01-01' }) as Folder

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

test('breadcrumbs never reveal folders missing from the visible list (locked/hidden)', () => {
  // 'Secret' and its child are locked: the snapshot omits them, so only the visible chain can appear.
  const visible = [f('1', 'Holidays', null)]
  const crumbs = breadcrumbs(visible, { type: 'folder', id: 'secret-child', deep: true })
  assert.deepEqual(crumbs.map((c) => c.label), ['Library'])
  const text = JSON.stringify(crumbs)
  assert.ok(!/Secret/i.test(text))
})
