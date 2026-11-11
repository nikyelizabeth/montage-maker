/**
 * UX-bookmarks-rename-lock-previews-custom-image: pure rules for rename fallback,
 * lock-preview gating, customImageKey persistence, and Home tile sync.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  addBookmark,
  normalizeData,
  showBookmarkPreviews,
  updateBookmark
} from '../src/shared/browser'
import {
  addBookmarkToHome,
  defaultHomeLayout,
  homeBookmarkLabel,
  homeBookmarkPreviewKey,
  renameHomeBookmark,
  repairHomeLayout,
  setHomeBookmarkCustomImage,
  syncHomeBookmarkTitle
} from '../src/shared/homeLayout'

test('rename: empty title falls back to page title / url', () => {
  let list = addBookmark([], { id: '1', title: 'Page Title', url: 'https://example.com/x' }, [])
  list = updateBookmark(list, '1', { title: '  My Name  ' }, [])
  assert.equal(list[0]!.title, 'My Name')
  list = updateBookmark(list, '1', { title: '   ' }, [])
  assert.equal(list[0]!.title, 'https://example.com/x')
})

test('customImageKey: set, reset, and old bookmarks still load', () => {
  let list = addBookmark([], { id: '1', title: 'A', url: 'https://a.example/', customImageKey: 'abc123' }, [])
  assert.equal(list[0]!.customImageKey, 'abc123')
  list = updateBookmark(list, '1', { customImageKey: 'def456' }, [])
  assert.equal(list[0]!.customImageKey, 'def456')
  list = updateBookmark(list, '1', { customImageKey: null }, [])
  assert.equal(list[0]!.customImageKey, undefined)
  const old = normalizeData({
    bookmarks: [{ id: 'legacy', title: 'Legacy', url: 'https://legacy.example/' }],
    folders: [],
    prefs: {}
  })
  assert.equal(old.bookmarks[0]!.customImageKey, undefined)
  assert.equal(old.bookmarks[0]!.title, 'Legacy')
  const withImg = normalizeData({
    bookmarks: [{ id: 'n', title: 'N', url: 'https://n.example/', customImageKey: 'key_1', showOnBar: true }],
    folders: [],
    prefs: {}
  })
  assert.equal(withImg.bookmarks[0]!.customImageKey, 'key_1')
  assert.equal(withImg.bookmarks[0]!.showOnBar, true)
})

test('showBookmarkPreviews: locked browser hides unless allowed; profile lock always hides', () => {
  assert.equal(showBookmarkPreviews({ browserLocked: false, allowWhileLocked: false }), true)
  assert.equal(showBookmarkPreviews({ browserLocked: true, allowWhileLocked: false }), false)
  assert.equal(showBookmarkPreviews({ browserLocked: true, allowWhileLocked: true }), true)
  assert.equal(showBookmarkPreviews({ browserLocked: false, allowWhileLocked: true, profileLocked: true }), false)
  assert.equal(showBookmarkPreviews({ browserLocked: true, allowWhileLocked: true, profileLocked: true }), false)
})

test('Home tile rename + custom image sync helpers', () => {
  let l = addBookmarkToHome(defaultHomeLayout(), {
    id: 'b1',
    url: 'https://example.com',
    title: 'Example',
    faviconKey: 'fav1'
  })
  assert.equal(homeBookmarkLabel(l.bookmarks[0]!), 'Example')
  assert.equal(homeBookmarkPreviewKey(l.bookmarks[0]!), 'fav1')
  l = renameHomeBookmark(l, 'b1', 'Home Name')
  assert.equal(homeBookmarkLabel(l.bookmarks[0]!), 'Home Name')
  l = renameHomeBookmark(l, 'b1', '  ')
  assert.equal(homeBookmarkLabel(l.bookmarks[0]!), 'Example')
  l = syncHomeBookmarkTitle(l, 'b1', 'Renamed Everywhere')
  assert.equal(l.bookmarks[0]!.title, 'Renamed Everywhere')
  assert.equal(l.bookmarks[0]!.name, undefined)
  assert.equal(homeBookmarkLabel(l.bookmarks[0]!), 'Renamed Everywhere')
  l = setHomeBookmarkCustomImage(l, 'b1', 'img99')
  assert.equal(homeBookmarkPreviewKey(l.bookmarks[0]!), 'img99')
  l = setHomeBookmarkCustomImage(l, 'b1', null)
  assert.equal(homeBookmarkPreviewKey(l.bookmarks[0]!), 'fav1')
  // Old Home layouts without customImageKey still repair.
  const repaired = repairHomeLayout({
    bookmarks: [{ id: 'x', url: 'https://x.test', title: 'X', faviconKey: 'f' }]
  })
  assert.equal(repaired.bookmarks[0]!.customImageKey, undefined)
  assert.equal(repaired.bookmarks[0]!.faviconKey, 'f')
})
