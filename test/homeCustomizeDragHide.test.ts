import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const hub = readFileSync('src/renderer/src/components/HubView.tsx', 'utf8')
const layout = readFileSync('src/shared/homeLayout.ts', 'utf8')
const store = readFileSync('src/renderer/src/store/homeLayout.ts', 'utf8')
const mainBg = readFileSync('src/main/homeBackground.ts', 'utf8')
const preload = readFileSync('src/preload/index.ts', 'utf8')

test('Hub customize exposes drag, hidden tray, background and bookmark add', () => {
  assert.match(hub, /application\/x-mm-home-section/)
  assert.match(hub, /application\/x-mm-home-box/)
  assert.match(hub, /customize-hidden/)
  assert.match(hub, /customize-background/)
  assert.match(hub, /home-bg-computer/)
  assert.match(hub, /home-add-bookmarks/)
  assert.match(hub, /Ctrl\+Arrow|ArrowUp/)
  assert.match(hub, /undoHomeLayout/)
  assert.match(hub, /Reset Home layout/)
  assert.match(hub, /Remove from Home/)
})

test('layout model has boxes, background, bookmarks section', () => {
  assert.match(layout, /bookmarks/)
  assert.match(layout, /hiddenBoxes/)
  assert.match(layout, /HomeBackground/)
  assert.match(layout, /addBookmarkToHome/)
  assert.match(layout, /reorderBox/)
})

test('layout store keeps one-step undo; background sealed via thumbs helpers', () => {
  assert.match(store, /undoHomeLayout/)
  assert.match(mainBg, /sealThumbnail/)
  assert.match(mainBg, /thumbsDir/)
  assert.match(mainBg, /home-bg-/)
  assert.match(preload, /homeBgPick/)
  assert.match(preload, /homeBgRead/)
})

test('login/lock HomePage does not load custom hub background API', () => {
  const login = readFileSync('src/renderer/src/components/HomePage.tsx', 'utf8')
  assert.doesNotMatch(login, /homeBgRead|homeBgPick|hub-view--custom-bg/)
})
