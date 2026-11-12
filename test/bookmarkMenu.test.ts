import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bookmarkMenuItems, type BookmarkMenuHandlers } from '../src/renderer/src/components/bookmarkMenu'
import type { Bookmark } from '../src/shared/browser'

const bm = { id: 'b1', title: 'Site', url: 'https://example.com/', folder: null, showOnBar: false } as unknown as Bookmark

function handlers(log: string[]): BookmarkMenuHandlers {
  return {
    open: (u) => log.push(`open ${u}`),
    openInNewTab: (u) => log.push(`tab ${u}`),
    openInNewWindow: (u) => log.push(`win ${u}`),
    openInPrivateWindow: (u) => log.push(`priv ${u}`),
    rename: () => log.push('rename'),
    edit: (id) => log.push(`edit ${id}`),
    imageItems: () => [],
    addToHome: () => log.push('home'),
    setShowOnBar: (id, show) => log.push(`bar ${id} ${show}`),
    remove: (id) => log.push(`del ${id}`)
  }
}

test('bar and all-bookmarks menus share every item except the placement one', () => {
  const log: string[] = []
  const bar = bookmarkMenuItems(bm, 'bar', handlers(log))
  const all = bookmarkMenuItems(bm, 'all', handlers(log))
  assert.deepEqual(bar.map((i) => i.label), [
    'Open', 'Open in new tab', 'Open in new window', 'Open in private window', 'Rename…', 'Edit…', 'Change image…', 'Add to Home',
    'Move to bookmarks list only', 'Delete'
  ])
  assert.deepEqual(all.map((i) => i.label).filter((l) => l !== 'Add to bookmarks bar'), bar.map((i) => i.label).filter((l) => l !== 'Move to bookmarks list only'))
  assert.equal(all[8].label, 'Add to bookmarks bar')
})

test('menu items call the matching handlers', () => {
  const log: string[] = []
  const bar = bookmarkMenuItems(bm, 'bar', handlers(log))
  bar[0].onSelect?.()
  bar[1].onSelect?.()
  bar[2].onSelect?.()
  bar[3].onSelect?.()
  bar[8].onSelect?.()
  bookmarkMenuItems(bm, 'all', handlers(log))[8].onSelect?.()
  assert.deepEqual(log, [
    'open https://example.com/', 'tab https://example.com/', 'win https://example.com/', 'priv https://example.com/', 'bar b1 false', 'bar b1 true'
  ])
})

test('Add to bookmarks bar is disabled when the bookmark is already on the bar', () => {
  const on = { ...bm, showOnBar: true } as Bookmark
  assert.equal(bookmarkMenuItems(on, 'all', handlers([]))[8].disabled, true)
  assert.equal(bookmarkMenuItems(bm, 'all', handlers([]))[8].disabled, false)
})
