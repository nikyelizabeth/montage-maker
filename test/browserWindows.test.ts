import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'
import { MAX_TABS, MAX_TABS_ALL, MAX_WINDOWS, normalizeData, normalizeSavedWindows, emptyData } from '../src/shared/browser'
import {
  activateTab,
  activeOf,
  addTab,
  addWindow,
  initialWindows,
  MAIN_WINDOW,
  mayRememberWindows,
  mergeAll,
  moveTab,
  newWindowRefusal,
  nextWindowId,
  removeTab,
  restorableWindows,
  tabCount,
  tabRefusal,
  windowOf,
  windowRefusal,
  type Windows
} from '../src/shared/browserWindows'
import { WindowRegistry, type Sender } from '../src/main/windows'

const APP = 'file:///C:/app/resources/app.asar/out/renderer/index.html'
const from = (id: number, over: Partial<Sender> = {}): Sender => ({ id, topFrame: true, url: APP, ...over })

/** Window 1 holds tabs 1,2; window 2 holds 3; window 3 holds 4,5. */
function sample(): Windows {
  let w = initialWindows()
  w = addTab(w, 1, 1)
  w = addTab(w, 1, 2)
  w = addTab(addWindow(w, 2), 2, 3)
  w = addTab(addWindow(w, 3), 3, 4)
  w = addTab(w, 3, 5)
  return w
}

test('windows: tabs belong to one window, the main window always exists', () => {
  const w = sample()
  assert.equal(windowOf(w, 3)?.id, 2)
  assert.equal(tabCount(w), 5)
  assert.equal(activeOf(w, 1), 2, 'the newest tab is active')
  assert.equal(activeOf(activateTab(w, 1), 1), 1)
  assert.equal(nextWindowId(w, 1), 4, 'ids in use are skipped; 1 is the main window')
})

test('removing a tab: the window closes with its last tab, the main window stays', () => {
  const w = sample()
  const r = removeTab(w, 3)
  assert.deepEqual(r.closed, [2])
  assert.ok(!r.windows.some((x) => x.id === 2))
  let main = initialWindows()
  main = addTab(main, MAIN_WINDOW, 9)
  const m = removeTab(main, 9)
  assert.deepEqual(m.closed, [])
  assert.equal(m.windows[0]?.active, null)
  // The next tab becomes active when the active one closes.
  const n = removeTab(w, 2)
  assert.equal(activeOf(n.windows, 1), 1)
})

test('moving a tab keeps its id, makes it active in the new window and closes an emptied window', () => {
  const w = sample()
  const r = moveTab(w, 3, 1, 0)
  assert.ok(r.ok)
  if (!r.ok) return
  assert.deepEqual(r.windows.find((x) => x.id === 1)?.tabs, [1, 2, 3])
  assert.equal(activeOf(r.windows, 1), 3)
  assert.deepEqual(r.closed, [2], 'window 2 had only that tab')
  // The window it left keeps its other tabs.
  const q = moveTab(w, 4, 1, 0)
  assert.ok(q.ok && q.closed.length === 0 && q.windows.find((x) => x.id === 3)?.tabs.join() === '5')
})

test('moving to a new window, main window included, and a lone tab in an extra window stays put', () => {
  const w = sample()
  const r = moveTab(addWindow(w, 7), 1, 7, 7)
  assert.ok(r.ok && r.windows.find((x) => x.id === 7)?.tabs.join() === '1')
  const noop = moveTab(w, 3, 'new', 9)
  assert.ok(noop.ok && noop.to === 2 && noop.windows === w)
  const fresh = moveTab(w, 1, 'new', 9)
  assert.ok(fresh.ok && fresh.to === 9 && windowOf(fresh.windows, 1)?.id === 9)
  // The main window may be left empty and stays.
  let main = addTab(initialWindows(), 1, 1)
  main = addTab(addWindow(main, 2), 2, 2)
  const out = moveTab(main, 1, 2, 2)
  assert.ok(out.ok && out.windows.some((x) => x.id === 1 && x.tabs.length === 0))
  assert.ok(!moveTab(w, 99, 1, 0).ok)
  assert.ok(!moveTab(w, 1, 42, 0).ok, 'no such window')
})

test('caps: eight windows, a tab limit per window and in all, with clear messages', () => {
  let w = initialWindows()
  for (let i = 2; i <= MAX_WINDOWS; i++) w = addWindow(w, i)
  assert.equal(w.length, MAX_WINDOWS)
  assert.match(windowRefusal(w) ?? '', new RegExp(`${MAX_WINDOWS} Browser windows`))
  assert.match(newWindowRefusal(w) ?? '', /Browser windows/)
  assert.equal(windowRefusal(w.slice(1)), null)
  const moved = moveTab(addTab(addTab(w, 1, 1), 2, 2), 1, 'new', 99)
  assert.ok(!moved.ok && /Browser windows/.test(moved.error))
  // One window full: no new tab, and no tab moved into it.
  let full = addWindow(initialWindows(), 2)
  for (let i = 1; i <= MAX_TABS; i++) full = addTab(full, 1, i)
  full = addTab(full, 2, 100)
  assert.match(tabRefusal(full, 1) ?? '', new RegExp(`${MAX_TABS} tabs`))
  assert.equal(tabRefusal(full, 2), null)
  const into = moveTab(full, 100, 1, 0)
  assert.ok(!into.ok && new RegExp(`${MAX_TABS} tabs`).test(into.error))
  assert.match(tabRefusal(full, 3) ?? '', /not open/)
  // The total cap.
  let all = initialWindows()
  for (let win = 1; win <= 4; win++) {
    all = addWindow(all, win)
    for (let i = 0; i < 10 && tabCount(all) < MAX_TABS_ALL; i++) all = addTab(all, win, win * 100 + i)
  }
  assert.equal(tabCount(all), MAX_TABS_ALL)
  assert.match(tabRefusal(all, 4) ?? '', /in all Browser windows/)
})

test('merge all: every tab joins one window in order, emptied windows close, a full window leaves the rest', () => {
  const w = sample()
  const m = mergeAll(w, 1)
  assert.deepEqual(m.moved, [3, 4, 5])
  assert.deepEqual(m.closed, [2, 3])
  assert.deepEqual(m.windows.map((x) => x.id), [1])
  assert.deepEqual(m.windows[0]?.tabs, [1, 2, 3, 4, 5])
  assert.equal(activeOf(m.windows, 1), 2, 'the target keeps its active tab')
  // Merging into an extra window leaves the main window empty but open.
  const e = mergeAll(w, 3)
  assert.deepEqual(e.windows.map((x) => x.id), [1, 3])
  assert.equal(e.windows[0]?.tabs.length, 0)
  // Not everything fits.
  let big = addWindow(initialWindows(), 2)
  for (let i = 1; i <= MAX_TABS - 1; i++) big = addTab(big, 1, i)
  big = addTab(addTab(addTab(big, 2, 101), 2, 102), 2, 103)
  const part = mergeAll(big, 1)
  assert.equal(part.moved.length, 1)
  assert.equal(part.left, 2)
  assert.deepEqual(part.closed, [])
  assert.equal(part.windows.find((x) => x.id === 2)?.tabs.length, 2)
})

test('remembered windows: not for a guest, not while locked, not when pop-outs are not remembered', () => {
  const saved = normalizeSavedWindows([
    { urls: ['https://a.example/', 'javascript:1'], active: 5, bounds: { x: 10, y: 20, width: 800, height: 600 }, maximized: true },
    { urls: [], active: 0, bounds: { x: 'a' }, maximized: 'yes' },
    'junk'
  ])
  assert.deepEqual(saved[0], { urls: ['https://a.example/'], active: 0, bounds: { x: 10, y: 20, width: 800, height: 600 }, maximized: true })
  assert.deepEqual(saved[1], { urls: [], active: 0, bounds: null, maximized: false })
  const ok = { remember: true, guest: false, locked: false }
  assert.equal(restorableWindows(saved, ok).length, 2)
  assert.equal(restorableWindows(saved, { ...ok, guest: true }).length, 0)
  assert.equal(restorableWindows(saved, { ...ok, locked: true }).length, 0)
  assert.equal(restorableWindows(saved, { ...ok, remember: false }).length, 0)
  assert.equal(mayRememberWindows({ guest: true }), false)
  assert.equal(mayRememberWindows({ guest: false }), true)
  // Only the cap's worth of windows is read from the file; the file keeps addresses only.
  assert.equal(normalizeSavedWindows(Array.from({ length: 30 }, () => ({ urls: ['https://a.example/'] }))).length, MAX_WINDOWS - 1)
  assert.deepEqual(emptyData().windows, [])
  assert.deepEqual(normalizeData({ windows: [{ urls: ['file:///C:/x'] }] }).windows[0]?.urls, [])
  assert.deepEqual(normalizeData({}).windows, [])
})

test('IPC: extra Browser windows are Browser-only renderers; pages and unknown senders get nothing', () => {
  const r = new WindowRegistry<string>()
  r.register(1, 'editor', 'editor')
  r.register(5, 'workspace', 'browser window 2') // an extra Browser window is registered like the Browser pop-out
  for (const ch of ['browser:get', 'browser:do', 'browser:bounds', 'browser:overlay']) assert.equal(r.refusal(from(5), ch, 'invoke'), null, ch)
  for (const ch of ['session:set', 'project:save', 'security:setLock', 'workspace:popOut']) assert.ok(r.refusal(from(5), ch, 'invoke'), `${ch} stays editor-only`)
  assert.ok(r.refusal(from(77), 'browser:do', 'invoke'), 'a web page (not registered) is refused')
  assert.ok(r.refusal(from(5, { topFrame: false }), 'browser:do', 'invoke'), 'a sub-frame is refused')
  assert.ok(r.refusal(from(5, { url: 'https://example.com/' }), 'browser:do', 'invoke'), 'a window that left the app page is refused')
  r.unregister(5)
  assert.ok(r.refusal(from(5), 'browser:do', 'invoke'), 'a closed window is refused')
})

test('browser.ts: every Browser call is tied to the window it came from, and windows are made through the guard', () => {
  const src = readSource('src/main/browser.ts')
  // The sender must be a Browser window (the main host or an extra one); the editor may only open a new window or, for its
  // Settings > Security > Browser tab, use the saved-data actions (still refused while the Browser is locked).
  assert.match(src, /const w = windowOfSender\(e\.sender\.id\)/)
  assert.match(src, /\(action === 'newWindow' \|\| \(action !== undefined && DATA_ACTIONS\.has\(action\)\)\) && registry\.roleOf\(e\.sender\.id\) === 'editor'/)
  const data = src.match(/const DATA_ACTIONS: ReadonlySet<string> = new Set\(\[([^\]]*)\]\)/)![1]!
  for (const nav of ['open', 'go', 'home', 'historyList', 'historyOpen', 'bookmark', 'unlock', 'lock', 'moveTab', 'mediaScan']) assert.ok(!data.includes(`'${nav}'`), `${nav} is not a data action`)
  assert.match(src, /throw new Error\('This window does not host the Browser\.'\)/)
  assert.doesNotMatch(src, /new BrowserWindow\(/)
  const ws = readSource('src/main/workspaceWindows.ts')
  assert.match(ws, /createAppWindow\('workspace', \{[^]*?title: `Browser · \$\{BRAND\}`/)
  // Pages never get a preload; the extra window's own renderer does (it is the app's page, not a web page).
  assert.match(ws, /view=browser&bw=1/)
})
