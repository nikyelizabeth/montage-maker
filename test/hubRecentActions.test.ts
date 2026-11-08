/**
 * UX-home-thumbnails-and-evidence CP2: each recent project card has a hover/focus action row (Open + a "more" menu with
 * Reveal in folder and Remove from recents), wired in App to the real handlers. Duplicate is not offered (not built yet).
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const hub = readFileSync('src/renderer/src/components/HubView.tsx', 'utf8')
const app = readFileSync('src/renderer/src/App.tsx', 'utf8')
const css = readFileSync('src/renderer/src/styles.css', 'utf8')

test('recent cards have an action row with Open and a more menu', () => {
  assert.match(hub, /data-hub="recent-actions"/)
  assert.match(hub, /data-hub="recent-open"[^>]*onClick=\{\(\) => onOpenRecent\(f\)\}/)
  assert.match(hub, /label: 'Reveal in folder', onSelect: \(\) => onRevealRecent\(f\)/)
  assert.match(hub, /label: 'Remove from recents'[^}]*onSelect: \(\) => onRemoveRecent\(f\)/)
  assert.doesNotMatch(hub, /label: 'Duplicate/)
})

test('the actions show on hover and keyboard focus', () => {
  assert.match(css, /\.hub-recent-item:hover \.hub-recent-actions, \.hub-recent-item:focus-within \.hub-recent-actions \{ display: flex/)
})

test('App wires Reveal to the shell and Remove to the recent list only', () => {
  assert.match(app, /onRevealRecent=\{\(f\) => void window\.api\.showItem\(f\)\}/)
  assert.match(app, /onRemoveRecent=\{[^\n]*recent: settings\.ui\.recent\.filter\(\(r\) => r !== f\)/)
})
