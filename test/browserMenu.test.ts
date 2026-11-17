import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { readSource } from './helpers/source'
import path from 'node:path'
import { addBookmark, bookmarkMessage, bookmarkOutcome, MAX_BOOKMARKS, barBookmarks, barFit, barVisible, checkUrl, ensureBarChips, listOnlyBookmarks, moveOnBar, normalizeData, normalizePrefs, setOnBar, updateBookmark, type Bookmark } from '../src/shared/browser'
import { buildMenu, entryLabel, menuTarget, type MenuId, type MenuInput } from '../src/shared/browserMenu'
import { itemFromAddress, kindOfAddress } from '../src/shared/pageMedia'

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
const ids = (i: Partial<MenuInput>): MenuId[] => buildMenu({ ...base, ...i }).map((e) => e.id)
const entry = (i: Partial<MenuInput>, id: MenuId) => buildMenu({ ...base, ...i }).find((e) => e.id === id)

test('no target: page items and the standard items only', () => {
  assert.equal(menuTarget(base), 'none')
  assert.deepEqual(ids({}), ['page:home', 'page:bm-bar', 'page:bm-list', 'page:add-home', 'back', 'forward', 'reload', 'page:tabwindow', 'copy', 'selectAll'])
  assert.equal(entry({}, 'back')?.enabled, true)
  assert.equal(entry({}, 'forward')?.enabled, false)
  assert.equal(entry({}, 'copy')?.enabled, false)
  assert.equal(entry({}, 'page:add-home')?.label, 'Add to Home')
})

test('link: open, download, copy, home page and the two bookmark choices', () => {
  const m = ids({ linkUrl: 'https://example.com/a.html' })
  assert.equal(menuTarget({ ...base, linkUrl: 'https://example.com/a.html' }), 'link')
  for (const id of ['link:newtab', 'link:newwindow', 'link:download', 'link:copy', 'link:home', 'link:bm-bar', 'link:bm-list', 'link:add-home'] as MenuId[]) assert.ok(m.includes(id), id)
  assert.ok(!m.includes('page:home'))
  // A page is not a file: the download item is there but disabled with a reason; a media file enables it.
  const page = entry({ linkUrl: 'https://example.com/a.html' }, 'link:download')!
  assert.equal(page.enabled, false)
  assert.match(entryLabel(page), /Only video, audio and image files/)
  assert.equal(entry({ linkUrl: 'https://example.com/clip.mp4' }, 'link:download')?.enabled, true)
  assert.equal(entry({ linkUrl: 'https://example.com/a.html' }, 'link:add-home')?.label, 'Add link to Home')
})

test('non-web links get no link items', () => {
  for (const linkUrl of ['javascript:alert(1)', 'mailto:a@b.c', 'file:///C:/x', 'https://u:p@example.com/']) {
    assert.equal(menuTarget({ ...base, linkUrl }), 'none', linkUrl)
    assert.ok(!ids({ linkUrl }).some((i) => i.startsWith('link:')), linkUrl)
  }
})

test('image, video and audio: the six media items (incl. Send to project)', () => {
  for (const mediaType of ['image', 'video', 'audio']) {
    const i = { mediaType, srcUrl: `https://example.com/file.${mediaType === 'image' ? 'png' : mediaType === 'video' ? 'mp4' : 'mp3'}` }
    assert.equal(menuTarget({ ...base, ...i }), mediaType)
    const entries = buildMenu({ ...base, ...i })
    for (const id of ['media:newtab', 'media:download', 'media:library', 'media:project', 'media:convert', 'media:copy'] as MenuId[]) assert.equal(entries.find((e) => e.id === id)?.enabled, true, `${mediaType} ${id}`)
    assert.equal(entries.find((e) => e.id === 'media:library')?.label, 'Download to Library…')
    assert.equal(entries.find((e) => e.id === 'media:project')?.label, 'Send to project…')
  }
})

test('blob and protected media: the download items are disabled with the sidebar explanation', () => {
  const blob = { mediaType: 'video', srcUrl: 'blob:https://example.com/abc' }
  for (const id of ['media:download', 'media:library', 'media:project', 'media:convert'] as MenuId[]) {
    const e = entry(blob, id)!
    assert.equal(e.enabled, false)
    assert.match(e.reason ?? '', /cannot be fetched by address/)
  }
  assert.equal(entry(blob, 'media:newtab')?.enabled, false)
  const drm = { mediaType: 'video', srcUrl: 'https://example.com/v.mp4', media: { certainty: 'unsupported' as const, note: 'Protected by DRM.' } }
  assert.equal(entry(drm, 'media:download')?.enabled, false)
  assert.equal(entry(drm, 'media:download')?.reason, 'Protected by DRM.')
  assert.equal(entry(drm, 'media:newtab')?.enabled, true)
  assert.equal(entry({ mediaType: 'audio', srcUrl: 'data:audio/mp3;base64,AAAA' }, 'media:download')?.enabled, false)
})

test('media without an address is not a media target', () => {
  assert.equal(menuTarget({ ...base, mediaType: 'image', srcUrl: '' }), 'none')
  assert.equal(menuTarget({ ...base, mediaType: 'canvas', srcUrl: 'https://example.com/x.png' }), 'none')
})

test('no menu while locked; edit items depend on the click', () => {
  assert.deepEqual(buildMenu({ ...base, locked: true, linkUrl: 'https://example.com/' }), [])
  assert.ok(!ids({}).includes('paste'))
  assert.equal(entry({ editable: true, canPaste: true }, 'paste')?.enabled, true)
  assert.equal(entry({ hasSelection: true }, 'copy')?.enabled, true)
  assert.ok(!ids({}).includes('inspect' as MenuId))
})

test('only the Browser tabs have a native right-click menu (app windows never do)', () => {
  const dir = path.join(process.cwd(), 'src', 'main')
  const users = readdirSync(dir).filter((f) => f.endsWith('.ts') && /['"]context-menu['"]/.test(readSource(path.join(dir, f))))
  assert.deepEqual(users, ['browser.ts'])
  const src = readSource(path.join(dir, 'browser.ts'))
  // It is attached in wire(), to a tab's own web contents, and refuses to open while locked.
  assert.match(src, /wc\.on\('context-menu'/)
  assert.match(src, /if \(locked \|\| hooks\?\.appLocked\(\)[^\n]*\) return\n  const click/)
})

test('page bookmark and home items need a web page address', () => {
  assert.ok(!ids({ pageUrl: '' }).includes('page:bm-bar'))
  assert.ok(!ids({ pageUrl: 'file:///C:/x.html' }).includes('page:home'))
})

test('set-home validation is http and https only', () => {
  for (const ok of ['https://a.com/', 'http://a.com/x']) assert.equal(checkUrl(ok).ok, true, ok)
  for (const bad of ['javascript:alert(1)', 'file:///C:/x', 'data:text/html,x', 'ftp://a.com', 'media://local/x', '']) assert.equal(checkUrl(bad).ok, false, bad)
})

test('addresses are judged by extension and built into list entries', () => {
  assert.equal(kindOfAddress('https://a.com/x.MP4?t=1'), 'video')
  assert.equal(kindOfAddress('https://a.com/x.jpg'), 'image')
  assert.equal(kindOfAddress('https://a.com/x.gif'), 'gif')
  assert.equal(kindOfAddress('https://a.com/x.html'), null)
  assert.equal(kindOfAddress('blob:https://a.com/x'), null)
  assert.equal(itemFromAddress('https://a.com/x.png', 'image')?.certainty, 'likely')
  assert.equal(itemFromAddress('blob:https://a.com/x', 'video')?.certainty, 'unsupported')
  assert.equal(itemFromAddress('file:///C:/x.png', 'image'), null)
})

// --- Bookmarks bar ---------------------------------------------------------------------------------------------------

const bm = (id: string, showOnBar: boolean): Bookmark => ({ id, title: id, url: `https://${id}.example.com/`, folder: null, showOnBar })

test('older mixed bookmarks keep their bar flags; all-list-only sets are promoted to chips', () => {
  const d = normalizeData({
    bookmarks: [
      { id: 'a', title: 'A', url: 'https://a.com/' },
      { id: 'b', title: 'B', url: 'https://b.com/', showOnBar: true },
      { id: 'c', title: 'C', url: 'https://c.com/', showOnBar: 'yes' }
    ]
  })
  assert.deepEqual(d.bookmarks.map((b) => b.showOnBar), [false, true, false])
  assert.equal(barVisible(d.prefs.showBar, d.bookmarks), true)
  // Owner 2026-11-08: the bar shows whenever there is a bookmark, even one that is only in the list (it is in "All bookmarks").
  const onlyList = normalizeData({ bookmarks: [{ id: 'a', title: 'A', url: 'https://a.com/' }] }).bookmarks
  assert.equal(barVisible(true, onlyList), true)
  // Owner 2026-11-10: a profile with only list-only bookmarks still gets chips on the bar.
  assert.equal(onlyList[0]?.showOnBar, true)
  assert.deepEqual(listOnlyBookmarks(d.bookmarks).map((b) => b.id), ['a', 'c'])
})

test('the star puts a new bookmark on the bar; the bar has an "All bookmarks" menu for the rest', () => {
  const src = readSource(new URL('../src/main/browser.ts', import.meta.url))
  assert.match(src, /action === 'bookmark'[\s\S]{0,500}showOnBar: true/)
  const bar = readSource(new URL('../src/renderer/src/components/BookmarksBar.tsx', import.meta.url))
  assert.match(bar, /data-testid="bookmarks-bar-all"/)
  assert.match(bar, /bookmarks\.length > 0/)
  assert.match(bar, /ctrlKey|\.metaKey/)
  assert.match(bar, /onAuxClick/)
  const cmds = readSource(new URL('../src/shared/commands.ts', import.meta.url))
  assert.match(cmds, /'browser\.bookmarksBar', 'Show bookmarks bar'[\s\S]{0,200}shortcut: 'Mod\+Shift\+B'/)
})

test('showBar preference defaults to on and the bar is hidden when empty or switched off', () => {
  assert.equal(normalizePrefs({}).showBar, true)
  assert.equal(normalizePrefs({ showBar: false }).showBar, false)
  assert.equal(barVisible(false, [bm('a', true)]), false)
  assert.equal(barVisible(true, []), false)
})

test('adding with a bar choice; the same address only changes its bar setting', () => {
  let l = addBookmark([], { id: '1', title: 'One', url: 'https://one.com/', showOnBar: true }, [])
  assert.equal(l[0]?.showOnBar, true)
  l = addBookmark(l, { id: '2', title: 'One again', url: 'https://one.com/', showOnBar: false }, [])
  assert.equal(l.length, 1)
  assert.equal(l[0]?.showOnBar, false)
  l = addBookmark(l, { id: '3', title: 'Two', url: 'https://two.com/' }, [])
  // Owner 2026-11-10: omit showOnBar → on the bar by default (chips, not only All bookmarks).
  assert.equal(l[1]?.showOnBar, true)
  l = addBookmark(l, { id: '5', title: 'List', url: 'https://list.com/', showOnBar: false }, [])
  assert.equal(l[2]?.showOnBar, false)
  assert.equal(addBookmark(l, { id: '4', title: 'x', url: 'javascript:1', showOnBar: true }, []).length, 3)
})

test('ensureBarChips promotes an all-list-only set; mixed lists stay mixed', () => {
  const none = [bm('a', false), bm('b', false)]
  assert.deepEqual(ensureBarChips(none).map((b) => b.showOnBar), [true, true])
  const mixed = [bm('a', true), bm('b', false)]
  assert.deepEqual(ensureBarChips(mixed).map((b) => [b.id, b.showOnBar]), [['a', true], ['b', false]])
  assert.deepEqual(barBookmarks(ensureBarChips(none)).map((b) => b.id), ['a', 'b'])
  const loaded = normalizeData({
    bookmarks: [
      { id: 'x', title: 'X', url: 'https://x.example/' },
      { id: 'y', title: 'Y', url: 'https://y.example/' }
    ]
  })
  assert.deepEqual(barBookmarks(loaded.bookmarks).map((b) => b.id), ['x', 'y'])
  assert.equal(listOnlyBookmarks(loaded.bookmarks).length, 0)
})

test('the menu reports what really happened: added, moved on the bar, already there, limit, invalid', () => {
  const add = (l: Bookmark[], url: string, bar: boolean): Bookmark[] => addBookmark(l, { id: url, title: 't', url, showOnBar: bar }, [])
  const l0: Bookmark[] = []
  const l1 = add(l0, 'https://one.com/', false)
  assert.equal(bookmarkOutcome(l0, l1, 'https://one.com/'), 'added')
  assert.equal(bookmarkMessage('added', false), 'Bookmarked in the bookmarks list.')
  assert.equal(bookmarkMessage('added', true), 'Bookmarked on the bookmarks bar.')
  const l2 = add(l1, 'https://one.com/', false)
  assert.equal(bookmarkOutcome(l1, l2, 'https://one.com/'), 'already')
  assert.equal(bookmarkMessage('already', false), 'Already bookmarked.')
  const l3 = add(l1, 'https://one.com/', true)
  assert.equal(bookmarkOutcome(l1, l3, 'https://one.com/'), 'bar-changed')
  assert.equal(bookmarkOutcome(l1, add(l1, 'javascript:1', false), 'javascript:1'), 'invalid')
  const full = Array.from({ length: MAX_BOOKMARKS }, (_, i) => bm(`b${i}`, false))
  const over = add(full, 'https://new.example/', false)
  assert.equal(over.length, MAX_BOOKMARKS)
  assert.equal(bookmarkOutcome(full, over, 'https://new.example/'), 'limit')
  assert.match(bookmarkMessage('limit', false), /limit reached/)
})

test('bar order is list order; showing puts it last, hiding removes it from the bar', () => {
  let l = [bm('a', true), bm('b', false), bm('c', true)]
  assert.deepEqual(barBookmarks(l).map((b) => b.id), ['a', 'c'])
  l = setOnBar(l, 'b', true)
  assert.deepEqual(barBookmarks(l).map((b) => b.id), ['a', 'c', 'b'])
  l = updateBookmark(l, 'a', { showOnBar: false }, [])
  assert.deepEqual(barBookmarks(l).map((b) => b.id), ['c', 'b'])
  assert.equal(l.length, 3)
})

test('dragging reorders bar bookmarks only', () => {
  const l = [bm('a', true), bm('x', false), bm('b', true), bm('c', true)]
  assert.deepEqual(barBookmarks(moveOnBar(l, 'c', 'a')).map((b) => b.id), ['c', 'a', 'b'])
  assert.deepEqual(barBookmarks(moveOnBar(l, 'a', null)).map((b) => b.id), ['b', 'c', 'a'])
  assert.deepEqual(moveOnBar(l, 'x', 'a'), l)
  assert.deepEqual(moveOnBar(l, 'a', 'x'), l)
  assert.equal(moveOnBar(l, 'a', 'a').length, 4)
})

test('overflow: everything fits, or the chevron takes room and the rest wait', () => {
  assert.equal(barFit([50, 50, 50], 200, 30), 3)
  // 4 x (50+4) = 216 > 200: chevron (34) + three (162) = 196 fits; a fourth does not.
  assert.equal(barFit([50, 50, 50, 50], 200, 30), 3)
  assert.equal(barFit([300], 100, 30), 0)
  assert.equal(barFit([], 100, 30), 0)
})
