import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveAppGate } from '../src/renderer/src/store/appGate'
import { startRoute } from '../src/shared/profile'
import { chooserTiles } from '../src/shared/loginChooser'
import type { VisibleEntry } from '../src/shared/profiles'

// Regression: dev build 1.6.9-dev.3 showed the profile picker (Nicole / Guest) twice, the home page and then
// the unlock screen, which lists the same tiles.
test('with an app lock the start goes straight to the unlock screen: one picker, never home then unlock', () => {
  const route = startRoute({ hasLock: true, hasName: true, autoOpen: false, setupWillAsk: false })
  assert.equal(route, 'unlock')
  const atHome = (route as string) === 'home' // what App.tsx stores
  assert.equal(resolveAppGate(false, atHome, false), 'unlock')
  // Picking a profile on that screen unlocks; the app opens with no further picker.
  assert.equal(resolveAppGate(true, atHome, false), null)
})

test('locking an open app shows the unlock screen only (atHome stays false)', () => {
  assert.equal(resolveAppGate(false, false, false), 'unlock')
})

test('the one picker lists only visible profiles', () => {
  // A hidden profile is not in the visible-only list the chooser receives, so no tile can exist for it.
  const entry = (id: string): VisibleEntry => ({ id, displayName: id, location: `C:\\p\\${id}`, isAdmin: false, visibility: 'always', lastUsed: 1, usernameHash: 'h' })
  const tiles = chooserTiles([entry('nicole')], 'nicole', true, 2)
  assert.deepEqual(
    tiles.map((t) => t.id),
    ['nicole']
  )
  assert.ok(!tiles.some((t) => t.id === 'hidden-one'))
})
