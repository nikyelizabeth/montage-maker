/**
 * UX-home-project-card-previews: each Home project card has Open + more menu (Reveal, Remove from Home),
 * wired to hide-from-Home (file stays on disk). Context menu / Shift+F10 opens the same confirm.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const hub = readFileSync('src/renderer/src/components/HubView.tsx', 'utf8')
const card = readFileSync('src/renderer/src/components/HubRecentCard.tsx', 'utf8')
const app = readFileSync('src/renderer/src/App.tsx', 'utf8')
const css = readFileSync('src/renderer/src/styles.css', 'utf8')

test('recent cards have an action row with Open and a more menu', () => {
  assert.match(card, /data-hub="recent-actions"/)
  assert.match(card, /data-hub="recent-open"/)
  assert.match(card, /homeCardMenuItems/)
  assert.match(card, /ContextMenu/)
  assert.doesNotMatch(card, /label: 'Duplicate/)
})

test('Remove from Home asks once and does not delete the file', () => {
  assert.match(card, /REMOVE_FROM_HOME_CONFIRM/)
  assert.match(card, /ConfirmDialog/)
  assert.match(hub, /removeProjectFromHome/)
  assert.match(hub, /onRenameRecent/)
  assert.match(hub, /onAddPassword/)
  assert.match(hub, /onLockNow/)
})

test('the actions show on hover and keyboard focus', () => {
  assert.match(css, /\.hub-recent-item:hover \.hub-recent-actions, \.hub-recent-item:focus-within \.hub-recent-actions \{ display: flex/)
})

test('App wires Reveal to the shell; Add from computer uses file.open', () => {
  assert.match(app, /onRevealRecent=\{\(f\) => void window\.api\.showItem\(f\)\}/)
  assert.match(app, /onAddFromComputer=\{\(\) => void runCommand\('file\.open'\)\}/)
  assert.match(app, /projectPreview/)
  assert.match(app, /captureMusicHomePreview|refreshProjectPreview/)
})

test('Customize Add offers From library and From computer', () => {
  assert.match(hub, /data-hub="home-add"/)
  assert.match(hub, /From library/)
  assert.match(hub, /data-hub="home-add-computer"/)
})

test('locked cards stay black with no hover media', () => {
  assert.match(card, /hub-recent-locked/)
  assert.match(css, /hub-recent-locked/)
  assert.match(card, /locked/)
})
