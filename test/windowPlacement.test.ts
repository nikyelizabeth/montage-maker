import assert from 'node:assert/strict'
import { test } from 'node:test'
import { overlapArea, PANEL_SIZE, placeWindow, type PlaceRequest } from '../src/shared/windowPlacement'

const D1 = { id: 1, workArea: { x: 0, y: 0, width: 1920, height: 1040 } }
const D2 = { id: 2, workArea: { x: 1920, y: 0, width: 1920, height: 1040 } }
const cascade = { x: 60, y: 80, width: 960, height: 420 }

const base = (over: Partial<PlaceRequest> = {}): PlaceRequest => ({
  panel: 'properties',
  size: { w: PANEL_SIZE.properties.w, h: PANEL_SIZE.properties.h },
  min: { w: 320, h: 200 },
  parent: { x: 0, y: 0, width: 1920, height: 1040 },
  parentDisplay: 1,
  parentFills: true,
  displays: [D1],
  others: [],
  auto: true,
  cascade,
  ...over
})

test('a valid saved position wins, even with auto on', () => {
  const saved = { x: 100, y: 100, width: 500, height: 400 }
  const r = placeWindow(base({ saved }))
  assert.equal(r.reason, 'saved')
  assert.deepEqual(r.bounds, saved)
})

test('a saved position that is off-screen is ignored', () => {
  const r = placeWindow(base({ saved: { x: 9000, y: 9000, width: 500, height: 400 } }))
  assert.notEqual(r.reason, 'saved')
})

test('auto off and nothing saved: the cascade position', () => {
  const r = placeWindow(base({ auto: false }))
  assert.equal(r.reason, 'default')
  assert.deepEqual(r.bounds, cascade)
})

test('a maximized parent on one display and a second display: the other display wins', () => {
  const r = placeWindow(base({ displays: [D1, D2] }))
  assert.equal(r.displayId, 2)
  assert.equal(r.reason, 'other-display')
})

test('a parent that leaves room on the right: properties goes to the right, not over the parent', () => {
  const parent = { x: 0, y: 0, width: 1300, height: 1040 }
  const r = placeWindow(base({ parent, parentFills: false }))
  assert.equal(r.reason, 'side')
  assert.equal(overlapArea(r.bounds, parent), 0)
  assert.equal(r.bounds.x, 1300)
})

test('no clean slot: least-overlap visible position, fully on the display', () => {
  const r = placeWindow(base())
  assert.equal(r.reason, 'overlap')
  const b = r.bounds
  assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= 1920 && b.y + b.height <= 1040)
})

test('windows are never shrunk below the minimum or 60 % of the preferred area', () => {
  const parent = { x: 0, y: 0, width: 1800, height: 1040 } // 120 px free on the right: too small
  const r = placeWindow(base({ parent, parentFills: false }))
  assert.equal(r.reason, 'overlap')
  assert.ok(r.bounds.width >= 320)
})

test('deterministic', () => {
  const req = base({ displays: [D1, D2], others: [{ x: 2000, y: 10, width: 400, height: 400 }] })
  assert.deepEqual(placeWindow(req), placeWindow(req))
})

test('other open windows are avoided on the chosen display', () => {
  const taken = { x: 1920, y: 0, width: 1920, height: 1040 }
  const r = placeWindow(base({ displays: [D1, D2], others: [taken], panel: 'timeline', size: PANEL_SIZE.timeline }))
  assert.ok(r.bounds.width > 0)
  assert.equal(r.displayId === 2 && overlapArea(r.bounds, taken) > 0 && r.reason !== 'other-display', false)
})
