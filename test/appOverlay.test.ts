import { test } from 'node:test'
import assert from 'node:assert/strict'
import { acquireAppOverlay, appOverlayCount } from '../src/renderer/src/store/appOverlay'

test('app overlay counter: nested panels/menus keep the Browser page parked until the last one closes', () => {
  assert.equal(appOverlayCount(), 0)
  const help = acquireAppOverlay()
  const menu = acquireAppOverlay()
  assert.equal(appOverlayCount(), 2)
  help()
  assert.equal(appOverlayCount(), 1)
  help() // releasing twice never underflows or closes the other overlay
  assert.equal(appOverlayCount(), 1)
  menu()
  assert.equal(appOverlayCount(), 0)
})
