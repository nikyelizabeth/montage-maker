import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  addBlocked,
  addBookmark,
  addFolder,
  addHistory,
  checkHomepage,
  checkUrl,
  decidePopup,
  defaultPrefs,
  DEFAULT_HOMEPAGE,
  fromTyped,
  normalizeData,
  normalizePrefs,
  removeFolder,
  renameFolder,
  searchBookmarks,
  setSiteAllowed,
  siteOf,
  updateBookmark,
  GESTURE_MS,
  MAX_HISTORY
} from '../src/shared/browser'

test('only http and https addresses without credentials are accepted', () => {
  assert.equal(checkUrl('https://example.com/a?b=1').ok, true)
  for (const bad of ['file:///C:/x', 'media://local/C:/x.mp4', 'javascript:alert(1)', 'data:text/html,hi', 'blob:https://a/b', 'ftp://a.com', 'chrome://gpu', 'https://u:p@example.com', 'https://', '', ' ', 'x'.repeat(3000)]) {
    assert.equal(checkUrl(bad).ok, false, bad)
  }
})

test('the address bar: addresses, bare hosts and searches', () => {
  assert.deepEqual(fromTyped('example.com/path'), { ok: true, url: 'https://example.com/path' })
  assert.deepEqual(fromTyped('localhost:3000'), { ok: true, url: 'https://localhost:3000/' })
  assert.deepEqual(fromTyped('http://example.com'), { ok: true, url: 'http://example.com/' })
  const s = fromTyped('cute cats & dogs')
  assert.ok(s.ok && s.url.startsWith('https://duckduckgo.com/?q=cute%20cats%20%26%20dogs'))
  assert.equal(fromTyped('file:///C:/Windows').ok, false)
  assert.equal(fromTyped('javascript:alert(1)').ok, false)
  assert.equal(fromTyped('   ').ok, false)
})

test('homepage: empty resets, bare hosts get https, junk and other schemes are refused', () => {
  assert.deepEqual(checkHomepage(''), { ok: true, url: DEFAULT_HOMEPAGE })
  assert.deepEqual(checkHomepage('example.org'), { ok: true, url: 'https://example.org/' })
  assert.equal(checkHomepage('not an address').ok, false)
  assert.equal(checkHomepage('file:///C:/').ok, false)
})

test('popups: blocked without a recent click, allowed with one, for allowed sites and once', () => {
  const base = { blockPopups: true, allowedSites: [] as string[], opener: 'https://www.a.com/x', target: 'https://b.com/', sinceGestureMs: Infinity }
  assert.equal(decidePopup(base), 'block')
  assert.equal(decidePopup({ ...base, sinceGestureMs: 200 }), 'open')
  assert.equal(decidePopup({ ...base, sinceGestureMs: GESTURE_MS + 1 }), 'block')
  assert.equal(decidePopup({ ...base, allowedSites: ['a.com'] }), 'open')
  assert.equal(decidePopup({ ...base, once: true }), 'open')
  assert.equal(decidePopup({ ...base, blockPopups: false }), 'open')
  // Never a non-web target, whatever the settings say.
  assert.equal(decidePopup({ ...base, blockPopups: false, target: 'file:///C:/x' }), 'block')
  assert.equal(decidePopup({ ...base, sinceGestureMs: 0, target: 'javascript:1' }), 'block')
})

test('blocked popups list: one entry per address, capped, newest last', () => {
  let l = addBlocked([], 'https://x.com/1', 'a.com', 1)
  l = addBlocked(l, 'https://x.com/2', 'a.com', 2)
  l = addBlocked(l, 'https://x.com/1', 'a.com', 3)
  assert.deepEqual(l.map((b) => b.id), [2, 3])
  for (let i = 0; i < 40; i++) l = addBlocked(l, `https://x.com/n${i}`, 'a.com', 10 + i)
  assert.equal(l.length, 20)
})

test('site exceptions add, dedupe and remove', () => {
  let s = setSiteAllowed([], 'a.com', true)
  s = setSiteAllowed(s, 'a.com', true)
  assert.deepEqual(s, ['a.com'])
  assert.deepEqual(setSiteAllowed(s, 'a.com', false), [])
  assert.equal(siteOf('https://WWW.Example.com/x'), 'example.com')
  assert.equal(siteOf('file:///x'), null)
})

test('preferences are normalized', () => {
  assert.deepEqual(normalizePrefs(undefined), defaultPrefs())
  const p = normalizePrefs({ homepage: 'javascript:1', startup: 'x', blockPopups: false, allowedSites: ['a.com', 'a.com', 'bad host!', 3], saveHistory: true, rememberSignIns: false, protect: true })
  assert.equal(p.homepage, DEFAULT_HOMEPAGE)
  assert.equal(p.startup, 'homepage')
  assert.equal(p.blockPopups, false)
  assert.deepEqual(p.allowedSites, ['a.com'])
  assert.equal(p.saveHistory, true)
  assert.equal(p.rememberSignIns, false)
  assert.equal(normalizePrefs({ startup: 'restore' }).startup, 'restore')
})

test('bookmarks and folders: add, edit, move, search, remove', () => {
  let folders = addFolder([], 'f1', 'Music')
  folders = addFolder(folders, 'f2', 'music') // same name ignoring case
  assert.equal(folders.length, 1)
  let b = addBookmark([], { id: 'b1', title: ' Song  site ', url: 'https://songs.example/', folder: 'f1' }, folders)
  b = addBookmark(b, { id: 'b2', title: 'Dup', url: 'https://songs.example/' }, folders)
  b = addBookmark(b, { id: 'b3', title: 'Bad', url: 'file:///C:/x' }, folders)
  b = addBookmark(b, { id: 'b4', title: '', url: 'https://other.example/p', folder: 'nope' }, folders)
  assert.deepEqual(b.map((x) => [x.id, x.title, x.folder]), [['b1', 'Song site', 'f1'], ['b4', 'https://other.example/p', null]])
  b = updateBookmark(b, 'b4', { title: 'Other', url: 'javascript:1', folder: 'f1' }, folders)
  assert.deepEqual([b[1]!.title, b[1]!.url, b[1]!.folder], ['Other', 'https://other.example/p', 'f1'])
  assert.deepEqual(searchBookmarks(b, folders, 'MUSIC').length, 2)
  assert.deepEqual(searchBookmarks(b, folders, 'songs').map((x) => x.id), ['b1'])
  folders = renameFolder(folders, 'f1', 'Tunes')
  const r = removeFolder(folders, b, 'f1')
  assert.equal(r.folders.length, 0)
  assert.ok(r.bookmarks.every((x) => x.folder === null) && r.bookmarks.length === 2, 'deleting a folder keeps its bookmarks')
})

test('history: consecutive duplicates merge, only web addresses, capped', () => {
  let h = addHistory([], { url: 'https://a.com/', title: 'A', at: 1 })
  h = addHistory(h, { url: 'https://a.com/', title: 'A2', at: 2 })
  h = addHistory(h, { url: 'file:///x', title: 'F', at: 3 })
  assert.equal(h.length, 1)
  assert.equal(h[0]!.title, 'A2')
  for (let i = 0; i < MAX_HISTORY + 50; i++) h = addHistory(h, { url: `https://a.com/${i}`, title: '', at: i })
  assert.equal(h.length, MAX_HISTORY)
})

test('the saved file drops anything unexpected', () => {
  const d = normalizeData({
    prefs: { homepage: 'https://h.example/' },
    folders: [{ id: 'f', name: 'F' }, { id: 'f', name: 'Again' }, { name: 'no id' }],
    bookmarks: [{ id: 'a', title: 'A', url: 'https://a.example/', folder: 'f' }, { id: 'a', title: 'dup', url: 'https://b.example/' }, { id: 'c', title: 'C', url: 'file:///x' }, { id: 'd', url: 'https://d.example/', folder: 'ghost' }],
    history: [{ url: 'https://a.example/', title: 'A', at: 5 }, { url: 'media://local/x', title: '', at: 6 }, { url: 'https://z/', at: 'x' }],
    session: ['https://s.example/', 'javascript:1', 4],
    password: 'hunter2'
  })
  assert.equal(d.folders.length, 1)
  assert.deepEqual(d.bookmarks.map((b) => [b.id, b.folder]), [['a', 'f'], ['d', null]])
  assert.equal(d.history.length, 1)
  assert.deepEqual(d.session, ['https://s.example/'])
  assert.equal(Object.keys(d).includes('password'), false)
  assert.deepEqual(normalizeData(null).bookmarks, [])
})
