import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'

// FIX-browser-bar-panels-lock-previews (owner 2026-11-08): visible Home, Media and Lock buttons, Bookmarks / History /
// Settings each their own box, Media never with the bookmarks.
const view = readSource(new URL('../src/renderer/src/components/BrowserView.tsx', import.meta.url))

test('toolbar: Home sits with Back/Forward/Reload, Media is a visible button with the found-items badge', () => {
  assert.match(view, /id: 'home', testId: 'browser-home', label: 'Home'[^\n]*act\('home'/)
  const media = view.slice(view.indexOf('data-testid="browser-media"') - 200, view.indexOf('data-testid="browser-media"') + 700)
  assert.match(media, /setPanel\(\(cur\) => \(cur === 'media' \? null : 'media'\)\)/)
  assert.match(media, /tab\.media\.count > 0 \? <Badge/)
})

test('toolbar: Downloads, Captures, Bookmarks and History buttons open their own boxes; Lock is a visible button that reuses the Browser lock', () => {
  assert.match(view, /id: 'downloads',\s*testId: 'browser-downloads-btn'[\s\S]*?setPanel\(\(cur\) => \(cur === 'downloads'/)
  assert.match(view, /id: 'captures',\s*testId: 'browser-captures-btn'[\s\S]*?setPanel\(\(cur\) => \(cur === 'captures'/)
  assert.match(view, /id: 'bookmarks', testId: 'browser-bookmarks'[^\n]*setPanel/)
  assert.match(view, /id: 'history', testId: 'browser-history-btn'[^\n]*setPanel/)
  const lock = view.slice(view.indexOf("testId: 'browser-lock'"), view.indexOf("testId: 'browser-lock'") + 500)
  assert.match(lock, /disabled: !state\.canProtect/)
  assert.match(lock, /run: \(\) => void act\('lock'\)/)
})

test('toolbar: Save to Library opens Media with Library forced (REACH-09); Media button stays', () => {
  assert.match(view, /data-testid="browser-media"/)
  assert.match(view, /data-testid="browser-save-to-library"/)
  assert.match(view, /Save to Library/)
  assert.match(view, /markBrowserForceLibrary\(\)/)
  assert.match(view, /mm-browser-save-to-library/)
  assert.match(view, /export function requestBrowserSaveToLibrary/)
})

test('toolbar: Send to project opens Media with Library + send arm (REACH-10); Media button stays', () => {
  assert.match(view, /data-testid="browser-send-to-project"/)
  assert.match(view, /Send to project/)
  assert.match(view, /markBrowserForceSendToProject\(\)/)
  assert.match(view, /mm-browser-send-to-project/)
  assert.match(view, /export function requestBrowserSendToProject/)
})

test('toolbar: Send to project uses importFolder (not download) and states no-Library / locked when disabled (FIX-REACH-10)', () => {
  const send = view.slice(view.indexOf('data-testid="browser-send-to-project"'), view.indexOf('data-testid="browser-send-to-project"') + 900)
  assert.match(send, /Icon name="importFolder"/)
  assert.doesNotMatch(send, /Icon name="download"/)
  assert.doesNotMatch(send, /Icon name="importFiles"/)
  assert.match(send, /disabled=\{!tab\?\.url \|\| !!sendBlock\}/)
  assert.match(send, /Send to project: \$\{sendBlock\}/)
  assert.match(view, /browserSendToProjectBlockReason\(libraryMissing\)/)
  const store = readSource(new URL('../src/renderer/src/store/browserSendToProject.ts', import.meta.url))
  assert.match(store, /export function browserSendToProjectBlockReason/)
  assert.match(store, /no Library yet/)
  assert.match(store, /project is locked/)
})

test('commands: Media, Save to Library, Send to project, Downloads, Captures and Browser home page are registered for Ctrl K and Tools > Browser (REACH-07/08/09/10)', async () => {
  const { commandById } = await import('../src/shared/commands')
  const { searchCommands } = await import('../src/shared/commandSearch')
  const { MENU_MODEL } = await import('../src/shared/menuModel')
  const ctx = { locked: false, projectLocked: false, projectProtected: false, projectEncrypted: false, windowsOpen: true, workspace: 'browser', musicStudio: true, capabilities: { assistant: true, aiModels: true } } as const
  const tools = JSON.stringify(MENU_MODEL.find((m) => m.label === 'Tools'))
  for (const [id, words, needs] of [
    ['browser.media', 'Media on this page', ['unlocked']],
    ['browser.saveToLibrary', 'Save to Library', ['unlocked']],
    ['browser.sendToProject', 'Send to project', ['unlocked', 'project-writable']],
    ['browser.downloads', 'Browser downloads', ['unlocked']],
    ['browser.captures', 'Browser captures', ['unlocked']],
    ['browser.home', 'Browser home page', ['unlocked']]
  ] as const) {
    const c = commandById(id)
    assert.ok(c, id)
    assert.deepEqual(c.needs, needs)
    assert.ok(searchCommands(words, ctx as never, 'win32', { limit: 50 }).some((h) => h.id === id), `${id} in Ctrl K`)
    assert.ok(tools.includes(`"${id}"`), `${id} under Tools`)
  }
  const app = readSource(new URL('../src/renderer/src/App.tsx', import.meta.url))
  assert.match(app, /'browser\.media': \{\s*run: \(\) => \{\s*openPage\('browser'\)\s*requestBrowserPanel\('media'\)/)
  assert.match(app, /'browser\.saveToLibrary': \{\s*run: \(\) => \{\s*openPage\('browser'\)\s*requestBrowserSaveToLibrary\(\)/)
  assert.match(app, /'browser\.sendToProject': \{\s*run: \(\) => \{\s*openPage\('browser'\)\s*requestBrowserSendToProject\(\)/)
  assert.match(app, /'browser\.downloads': \{\s*run: \(\) => \{\s*openPage\('browser'\)\s*requestBrowserPanel\('downloads'\)/)
  assert.match(app, /'browser\.captures': \{\s*run: \(\) => \{\s*openPage\('browser'\)\s*requestBrowserPanel\('captures'\)/)
  const { APP_COMMAND_IDS } = await import('../src/renderer/src/store/menuItems')
  assert.ok(APP_COMMAND_IDS.includes('browser.saveToLibrary'), 'App mounts browser.saveToLibrary handler')
  assert.ok(APP_COMMAND_IDS.includes('browser.sendToProject'), 'App mounts browser.sendToProject handler')
})

test('boxes: rare actions sit behind menus/tips, rows are cards (3451yi1a)', () => {
  const hist = view.slice(view.indexOf('function History('), view.indexOf('export function SignIns('))
  assert.match(hist, /<Menu label="Clear history…"/)
  assert.doesNotMatch(hist, /`Clear: \$\{/)
  assert.ok(hist.indexOf('Search history') < hist.indexOf('groups.map'), 'list follows the search field')
  const bm = view.slice(view.indexOf('function Bookmarks('), view.indexOf('type PwState'))
  assert.doesNotMatch(bm, /Show bookmarks bar/, 'the duplicate bar checkbox is only in Settings')
  assert.doesNotMatch(bm, /<p className="muted small">Right-click/)
  assert.match(bm, /addingFolder && \(/, 'the folder name field shows only after New folder')
  const settings = view.slice(view.indexOf('function Settings('), view.indexOf('export function BrowserView('))
  assert.doesNotMatch(settings, /<p className="muted small">Windows a page opens/, 'popups explanation is behind a tip')
})

test('boxes: no shared tab strip in the side panel, so Media is never next to the bookmarks; one close button per box', () => {
  assert.doesNotMatch(view, /label="Browser side panel"/)
  assert.doesNotMatch(view, /<Tabs\b/)
  assert.match(view, /className="browser-side-close" label=\{`Close \$\{PANEL_NAMES\[panel\]\}`\}/)
  // the "⋯" menu holds Settings and the bar switch, not the controls that are now buttons
  const more = view.slice(view.indexOf('const moreItems'), view.indexOf('const MIME'))
  assert.match(more, /Browser settings…/)
  assert.match(more, /bookmarks bar', shortcut: 'Ctrl\+Shift\+B'/)
  assert.doesNotMatch(more, /label: 'Home'|label: `Media|label: 'Bookmarks'|'Lock Browser'/)
})
