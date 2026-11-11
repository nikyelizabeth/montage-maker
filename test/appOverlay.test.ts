import { test } from 'node:test'
import assert from 'node:assert/strict'
import { acquireAppOverlay, appOverlayCount } from '../src/renderer/src/store/appOverlay'

test('app overlay counter: nested panels keep the Browser page hidden until the last one closes', () => {
  assert.equal(appOverlayCount(), 0)
  const help = acquireAppOverlay()
  const notifications = acquireAppOverlay()
  assert.equal(appOverlayCount(), 2)
  help()
  assert.equal(appOverlayCount(), 1)
  help() // releasing twice never underflows or closes the other panel
  assert.equal(appOverlayCount(), 1)
  notifications()
  assert.equal(appOverlayCount(), 0)
})
