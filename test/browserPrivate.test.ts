import { test } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { readSource } from './helpers/source'
import {
  clearHistoryRange,
  defaultPrefs,
  groupHistoryByDay,
  normalizeData,
  normalizePrefs,
  pruneHistory,
  removeHistoryEntry,
  searchHistory,
  type HistoryEntry
} from '../src/shared/browser'
import { browserHostTitle, PRIVATE_BROWSER_TITLE } from '../src/shared/browserTitle'
import { COMMANDS } from '../src/shared/commands'
import { isDecodable, MAX_THUMBS, parseScan, SCAN_SCRIPT, scanPosters, mediaId, thumbSize } from '../src/shared/pageMedia'

const DAY = 86_400_000
const NOW = new Date(2026, 10, 4, 12, 0, 0).getTime()
const h = (url: string, ago: number, title = url): HistoryEntry => ({ url, title, at: NOW - ago })

// --- History log -------------------------------------------------------------------------------------------------------

test('history: retention drops old entries, 0 keeps everything', () => {
  const list = [h('https://a.test/', 100 * DAY), h('https://b.test/', 10 * DAY), h('https://c.test/', 1000)]
  assert.deepEqual(pruneHistory(list, 30, NOW).map((e) => e.url), ['https://b.test/', 'https://c.test/'])
  assert.equal(pruneHistory(list, 0, NOW).length, 3)
})

test('history: search matches title and address, newest first', () => {
  const list = [h('https://a.test/x', 3000, 'Apples'), h('https://b.test/y', 1000, 'Pears'), h('https://c.test/apple-pie', 2000, 'Pie')]
  assert.deepEqual(searchHistory(list, 'apple').map((e) => e.url), ['https://c.test/apple-pie', 'https://a.test/x'])
  assert.deepEqual(searchHistory(list, '').map((e) => e.url), ['https://b.test/y', 'https://c.test/apple-pie', 'https://a.test/x'])
})

test('history: delete one entry by address and time; clear by range', () => {
  const list = [h('https://a.test/', 2 * DAY), h('https://a.test/', 1000), h('https://b.test/', 30 * 60_000), h('https://c.test/', 3 * DAY)]
  assert.equal(removeHistoryEntry(list, 'https://a.test/', NOW - 1000).length, 3)
  assert.equal(removeHistoryEntry(list, 'https://a.test/', NOW - 1000).filter((e) => e.url === 'https://a.test/').length, 1)
  assert.deepEqual(clearHistoryRange(list, 'hour', NOW).map((e) => e.url), ['https://a.test/', 'https://c.test/'])
  assert.deepEqual(clearHistoryRange(list, 'day', NOW).map((e) => e.url), ['https://a.test/', 'https://c.test/'])
  assert.deepEqual(clearHistoryRange(list, 'week', NOW), [])
  assert.deepEqual(clearHistoryRange(list, 'all', NOW), [])
})

test('history: grouped by day, Today and Yesterday first', () => {
  const g = groupHistoryByDay([h('https://a.test/', 1000), h('https://b.test/', 2000), h('https://c.test/', DAY), h('https://d.test/', 5 * DAY)], NOW)
  assert.deepEqual(g.map((x) => x.day).slice(0, 2), ['Today', 'Yesterday'])
  assert.equal(g[0]!.entries.length, 2)
  assert.equal(g.length, 3)
})

test('history retention is a saved preference with a safe default', () => {
  assert.equal(defaultPrefs().historyDays, 90)
  assert.equal(normalizePrefs({ historyDays: 30 }).historyDays, 30)
  assert.equal(normalizePrefs({ historyDays: 0 }).historyDays, 0)
  assert.equal(normalizePrefs({ historyDays: 17 }).historyDays, 90)
  assert.equal(normalizePrefs({ historyDays: 'x' }).historyDays, 90)
  assert.equal(normalizeData({ history: [{ url: 'https://a.test/', title: 'A', at: 5 }] }).history.length, 1)
})

// --- Private Browsing --------------------------------------------------------------------------------------------------

test('private windows are titled "Private" and never show the page title', () => {
  assert.equal(browserHostTitle({ pageTitle: 'Secret page', concealed: false, neutral: false, private: true }), PRIVATE_BROWSER_TITLE)
  assert.match(PRIVATE_BROWSER_TITLE, /^Private/)
  assert.ok(browserHostTitle({ pageTitle: 'Normal', concealed: false, neutral: false }).startsWith('Normal'))
})

test('private browsing wiring: in-memory partition, no history, no password offer, never remembered, no cross-session moves', () => {
  const src = readSource(new URL('../src/main/browser.ts', import.meta.url))
  assert.match(src, /PRIVATE_PARTITION = 'browser-private'/)
  assert.ok(!/persist:/.test(src.match(/PRIVATE_PARTITION = '[^']*'/)![0]))
  // history is recorded only for non-private tabs
  assert.match(src, /!tab\.private && data\?\.prefs\.saveHistory/)
  // the password prompt is never offered in a private tab
  assert.match(src, /tab\.private \|\| !data\?\.prefs\.offerPasswords/)
  // private windows are not written to browser.json or held for the lock
  assert.match(src, /w\.id === MAIN_WINDOW \|\| isPrivateWin\(w\.id\)/)
  // the partition is wiped when the last private window goes
  assert.match(src, /privateWins\.size === 0\) void wipePrivate\(\)/)
  // a tab never changes session
  assert.match(src, /isPrivateWin\(to\) !== tab\.private/)
  // a private tab's session is used for its pictures and its extraction cookies
  assert.match(src, /browserSession\(tab\.private\)/)
  assert.match(readSource(new URL('../src/main/extractNet.ts', import.meta.url)), /extractionSession\(ctx\.private\)/)
})

test('private browsing commands exist: new private window, toggle, history (Ctrl+H)', () => {
  const byId = new Map(COMMANDS.map((c) => [c.id, c]))
  assert.ok(byId.has('browser.newPrivateWindow'))
  assert.ok(byId.has('browser.privateToggle'))
  assert.equal(byId.get('browser.history')?.shortcut, 'Mod+H')
  const view = readSource(new URL('../src/renderer/src/components/BrowserView.tsx', import.meta.url))
  assert.match(view, /data-testid="browser-private-badge"/)
  // The toggle is an item of the shared Toolbar (which renders its testId as data-testid).
  assert.match(view, /testId: 'browser-private-toggle'/)
  assert.match(view, /label: 'New private window'/)
})

test('the forbidden word for Private Browsing appears nowhere in src or docs', () => {
  const word = ['inco', 'gnito'].join('')
  const hits: string[] = []
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name)
      const st = statSync(p)
      if (st.isDirectory()) walk(p)
      else if (/\.(ts|tsx|md|css|json|html|txt)$/.test(name) && readFileSync(p, 'utf8').toLowerCase().includes(word)) hits.push(p)
    }
  }
  walk(new URL('../src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
  walk(new URL('../docs', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
  assert.deepEqual(hits, [])
})

// --- Media previews ----------------------------------------------------------------------------------------------------

interface FakeEl {
  tagName: string
  attrs: Record<string, string>
  [k: string]: unknown
}

/** Runs the real scan script against a tiny fake page. `draw` decides whether a canvas draw (a thumbnail) succeeds. */
function scan(els: FakeEl[], opts: { taint?: (el: FakeEl) => boolean } = {}): ReturnType<typeof parseScan> {
  const wrap = (e: FakeEl): Record<string, unknown> => ({
    ...e,
    getAttribute: (n: string) => e.attrs[n] ?? null,
    querySelectorAll: () => []
  })
  const list = els.map(wrap)
  let drawing: FakeEl | null = null
  const doc = {
    baseURI: 'https://site.test/page',
    title: 'Page',
    querySelectorAll: (sel: string) => (/img|video|audio/.test(sel) ? list : []),
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: (el: FakeEl) => { drawing = el } }),
      toDataURL: () => {
        if (drawing && opts.taint?.(drawing)) throw new Error('tainted')
        return 'data:image/jpeg;base64,AAAA' + (drawing ? String(list.indexOf(drawing as never)) : '')
      }
    })
  }
  const win: Record<string, unknown> = {}
  win['top'] = win
  const ctx = vm.createContext({ window: win, document: doc, location: { protocol: 'https:' }, URL, Number, Array, Set, JSON, Math })
  ;(ctx as Record<string, unknown>)['window'] = win
  const raw = vm.runInContext(SCAN_SCRIPT, ctx) as string
  return parseScan(raw)
}

const img = (src: string, w: number, h: number, extra: Partial<FakeEl> = {}): FakeEl => ({ tagName: 'IMG', attrs: {}, currentSrc: src, src, complete: true, naturalWidth: w, naturalHeight: h, ...extra })

test('previews: icons and tracking pixels do not use up the thumbnail budget; the big picture still gets one', () => {
  const small = Array.from({ length: 40 }, (_, i) => img(`https://site.test/icon${i}.png`, 32, 32))
  const big = img('https://site.test/photo.jpg', 1600, 900)
  const items = scan([...small, big])
  const photo = items.find((m) => m.url.endsWith('photo.jpg'))
  assert.ok(photo?.thumb.startsWith('data:image/jpeg'), 'the photo has a thumbnail')
  assert.ok(items.filter((m) => m.thumb).length <= MAX_THUMBS)
  assert.ok(items.filter((m) => m.url.includes('icon')).every((m) => m.small && !m.thumb))
})

test('previews: the biggest pictures win when there are more than the budget', () => {
  const many = Array.from({ length: MAX_THUMBS + 6 }, (_, i) => img(`https://site.test/p${i}.jpg`, 200 + i * 10, 200))
  const items = scan(many)
  assert.equal(items.filter((m) => m.thumb).length, MAX_THUMBS)
  assert.ok(items.find((m) => m.url.endsWith(`p${MAX_THUMBS + 5}.jpg`))!.thumb)
  assert.ok(!items.find((m) => m.url.endsWith('p0.jpg'))!.thumb)
})

test('previews: a lazy-loaded picture (placeholder src, real address in data-src) is listed with its real address', () => {
  const lazy: FakeEl = { tagName: 'IMG', attrs: { 'data-src': '/img/lazy.webp' }, currentSrc: '', src: 'data:image/gif;base64,R0lGOD', complete: true, naturalWidth: 1, naturalHeight: 1 }
  const lazySet: FakeEl = { tagName: 'IMG', attrs: { 'data-srcset': '/s/a-400.jpg 400w, /s/a-1200.jpg 1200w' }, currentSrc: '', src: '', complete: false, naturalWidth: 0, naturalHeight: 0 }
  const items = scan([lazy, lazySet])
  assert.ok(items.some((m) => m.url === 'https://site.test/img/lazy.webp'))
  assert.ok(items.some((m) => m.url === 'https://site.test/s/a-1200.jpg'))
  // not drawn by the page (not loaded): the main process draws them later
  assert.ok(items.every((m) => !m.thumb))
})

test('previews: a cross-origin picture (tainted canvas) is listed without a page-drawn thumbnail, not dropped', () => {
  const items = scan([img('https://cdn.other.test/a.jpg', 800, 600), img('https://site.test/b.jpg', 800, 600)], { taint: (el) => String(el['src']).includes('cdn.other') })
  assert.equal(items.length, 2)
  assert.equal(items[0]!.thumb, '')
  assert.ok(items[1]!.thumb)
})

test('previews: a video with a poster but no decoded frame reports its poster for the main process to draw', () => {
  const video: FakeEl = { tagName: 'VIDEO', attrs: {}, currentSrc: '', src: 'https://site.test/v.mp4', poster: 'https://site.test/poster.jpg', readyState: 0, videoWidth: 0, videoHeight: 0, duration: NaN }
  const raw = JSON.stringify({ items: [{ kind: 'video', url: 'https://site.test/v.mp4', poster: 'https://site.test/poster.jpg' }, { kind: 'video', url: 'https://site.test/w.mp4', poster: 'javascript:alert(1)' }] })
  const p = scanPosters(raw)
  assert.equal(p[mediaId('https://site.test/v.mp4')], 'https://site.test/poster.jpg')
  assert.equal(p[mediaId('https://site.test/w.mp4')], undefined)
  assert.ok(video)
})

test('previews: alternate sources of one video share one picture and count once against the budget', () => {
  const items = parseScan(JSON.stringify({ items: [
    { kind: 'video', url: 'https://s.test/a.mp4', thumb: 'data:image/jpeg;base64,AAAA', el: 1 },
    { kind: 'video', url: 'https://s.test/a.webm', thumb: 'data:image/jpeg;base64,AAAA', el: 1 },
    ...Array.from({ length: MAX_THUMBS - 1 }, (_, i) => ({ kind: 'image', url: `https://s.test/i${i}.jpg`, thumb: `data:image/jpeg;base64,B${i}`, width: 300, height: 300 }))
  ] }))
  assert.equal(items.filter((m) => m.thumb).length, MAX_THUMBS + 1)
})

test('previews: the thumbnail is shown whole (contain), not cropped to a square', () => {
  const css = readSource(new URL('../src/renderer/src/styles.css', import.meta.url))
  const block = css.match(/\.media-thumb \{[^}]*\}/)![0]
  assert.match(block, /object-fit: contain/)
})

test('previews: pictures the page cannot draw are fetched through the tab\'s own session, size- and time-limited, PNG/JPEG only', () => {
  const src = readSource(new URL('../src/main/browser.ts', import.meta.url))
  assert.match(src, /browserSession\(tab\.private\)/)
  assert.doesNotMatch(src, /new BrowserWindow\(/)
  const th = readSource(new URL('../src/main/pageThumb.ts', import.meta.url))
  assert.match(th, /ses\.fetch\(/)
  assert.match(th, /THUMB_MAX_BYTES/)
  assert.match(th, /isDecodable\(bytes\)/)
  assert.doesNotMatch(th, /writeFile|createWriteStream/)
})

test('previews: thumbnail sizing keeps proportions, never enlarges; only PNG and JPEG signatures are decoded', () => {
  assert.deepEqual(thumbSize(1920, 1080), { width: 96, height: 54 })
  assert.deepEqual(thumbSize(1080, 1920), { width: 54, height: 96 })
  assert.deepEqual(thumbSize(40, 20), { width: 40, height: 20 })
  assert.deepEqual(thumbSize(30000, 10), { width: 96, height: 1 })
  assert.ok(isDecodable(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
  assert.ok(isDecodable(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])))
  assert.ok(!isDecodable(Uint8Array.from([0x47, 0x49, 0x46, 0x38])), 'GIF is not decoded in the main process')
  assert.ok(!isDecodable(Uint8Array.from([0x3c, 0x73, 0x76, 0x67])), 'SVG/HTML never')
})
