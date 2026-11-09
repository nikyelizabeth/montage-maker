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

test('toolbar: Bookmarks and History buttons open their own boxes; Lock is a visible button that reuses the Browser lock', () => {
  assert.match(view, /id: 'bookmarks', testId: 'browser-bookmarks'[^\n]*setPanel/)
  assert.match(view, /id: 'history', testId: 'browser-history-btn'[^\n]*setPanel/)
  const lock = view.slice(view.indexOf("testId: 'browser-lock'"), view.indexOf("testId: 'browser-lock'") + 500)
  assert.match(lock, /disabled: !state\.canProtect/)
  assert.match(lock, /run: \(\) => void act\('lock'\)/)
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
