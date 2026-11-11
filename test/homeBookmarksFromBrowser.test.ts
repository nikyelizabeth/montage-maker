import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import {
  addBookmarkToHome,
  defaultHomeLayout,
  parseHomeLayout,
  removeBookmarkFromHome,
  homeBookmarkLabel
} from '../src/shared/homeLayout'
import { buildMenu, type MenuInput } from '../src/shared/browserMenu'

const base: MenuInput = {
  locked: false,
  pageUrl: 'https://example.com/page',
  linkUrl: '',
  srcUrl: '',
  mediaType: 'none',
  media: null,
  canBack: true,
  canForward: false,
  hasSelection: false,
  editable: false,
  canPaste: false
}

test('Add to Home appears on page and link context menus', () => {
  const page = buildMenu(base).map((e) => e.id)
  assert.ok(page.includes('page:add-home'))
  const link = buildMenu({ ...base, linkUrl: 'https://example.com/a' }).map((e) => e.id)
  assert.ok(link.includes('link:add-home'))
  assert.ok(!link.includes('page:add-home'))
  assert.deepEqual(buildMenu({ ...base, locked: true }), [])
})

test('add from browser tile shape matches Customize; remove keeps bookmark id usable', () => {
  let l = defaultHomeLayout()
  l = addBookmarkToHome(l, { id: 'bm1', url: 'https://example.com', title: 'Example', faviconKey: 'abc123' })
  assert.equal(l.bookmarks.length, 1)
  assert.equal(l.bookmarks[0]!.faviconKey, 'abc123')
  assert.ok(!l.hidden.includes('bookmarks'))
  assert.equal(homeBookmarkLabel(l.bookmarks[0]!), 'Example')
  l = removeBookmarkFromHome(l, 'bm1')
  assert.equal(l.bookmarks.length, 0)
  // Re-add (browser bookmark still exists) restores the tile
  l = addBookmarkToHome(l, { id: 'bm1', url: 'https://example.com', title: 'Example' })
  assert.equal(l.bookmarks[0]!.id, 'bm1')
})

test('faviconKey survives parse; letter chip still available without it', () => {
  const raw = JSON.stringify({
    ...defaultHomeLayout(),
    bookmarks: [{ id: 'x', url: 'https://x.test', title: 'X', faviconKey: 'deadbeef' }]
  })
  const l = parseHomeLayout(raw)
  assert.equal(l.bookmarks[0]!.faviconKey, 'deadbeef')
  const noFav = addBookmarkToHome(defaultHomeLayout(), { id: 'y', url: 'https://y.test', title: 'Y' })
  assert.equal(noFav.bookmarks[0]!.faviconKey, undefined)
  assert.equal(homeBookmarkLabel(noFav.bookmarks[0]!).charAt(0), 'Y')
})

test('Browser surfaces wire Add to Home; favicon helper seals via thumbs', () => {
  const bar = readFileSync('src/renderer/src/components/BookmarksBar.tsx', 'utf8')
  const view = readFileSync('src/renderer/src/components/BrowserView.tsx', 'utf8')
  const store = readFileSync('src/renderer/src/store/homeBookmarks.ts', 'utf8')
  const main = readFileSync('src/main/browser.ts', 'utf8')
  const fav = readFileSync('src/main/homeFavicon.ts', 'utf8')
  const hub = readFileSync('src/renderer/src/components/HubView.tsx', 'utf8')
  const login = readFileSync('src/renderer/src/components/HomePage.tsx', 'utf8')
  assert.match(bar, /Add to Home/)
  assert.match(bar, /addBrowserBookmarkToHome/)
  assert.match(view, /Add to Home/)
  assert.match(view, /add-home/)
  assert.match(view, /onContextMenu/)
  assert.match(store, /addBrowserBookmarkToHome/)
  assert.match(store, /applyBookmarkTileToHome/)
  assert.match(store, /homeFaviconRead/)
  assert.match(main, /page:add-home/)
  assert.match(main, /addToHome/)
  assert.match(main, /fetchAndSealHomeFavicon/)
  assert.match(main, /sealThumbnail|homeFavicon/)
  assert.match(fav, /sealThumbnail/)
  assert.match(fav, /thumbsDir/)
  assert.match(fav, /home-fav-/)
  assert.match(fav, /ses\.fetch|Session/)
  assert.match(hub, /useHomeBookmarkFavicon/)
  assert.doesNotMatch(login, /homeFaviconRead|useHomeBookmarkFavicon|hub-bookmark-fav/)
  assert.ok(existsSync('src/main/homeFavicon.ts'))
})

test('open tile path uses in-app Browser helper (not a raw window open)', () => {
  const store = readFileSync('src/renderer/src/store/homeBookmarks.ts', 'utf8')
  const hub = readFileSync('src/renderer/src/components/HubView.tsx', 'utf8')
  assert.match(store, /browser\.do\('open'/)
  assert.match(hub, /openBrowserUrl|openBookmark/)
})
