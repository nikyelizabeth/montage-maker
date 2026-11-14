import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pickTestDesktop, splitDesktopIds, testDesktopPlacement, testLane, testWindowMode } from '../src/shared/testHooks'
import { guidBytes } from '../src/main/testDesktop'

const hooks = { MM_TEST_HOOKS: '1', MONTAGE_USER_DATA: 'C:\\Temp\\mm' }

test('window mode: desktop is the default under test hooks and behaves as background', () => {
  assert.equal(testWindowMode(hooks, false), 'background')
  assert.equal(testDesktopPlacement(hooks, false), true)
  for (const v of ['desktop', 'desktop2', ' Desktop ']) {
    assert.equal(testWindowMode({ ...hooks, MM_TEST_WINDOW_MODE: v }, false), 'background')
    assert.equal(testDesktopPlacement({ ...hooks, MM_TEST_WINDOW_MODE: v }, false), true)
  }
  for (const v of ['background', 'foreground', 'hidden']) {
    assert.equal(testWindowMode({ ...hooks, MM_TEST_WINDOW_MODE: v }, false), v)
    assert.equal(testDesktopPlacement({ ...hooks, MM_TEST_WINDOW_MODE: v }, false), false)
  }
  assert.equal(testWindowMode({ ...hooks, MM_TEST_WINDOW_MODE: 'bogus' }, false), 'background')
  assert.equal(testDesktopPlacement({ ...hooks, MM_TEST_WINDOW_MODE: 'bogus' }, false), false)
})

test('window mode: never honoured when packaged or without hooks/isolated data', () => {
  assert.equal(testWindowMode(hooks, true), null)
  assert.equal(testDesktopPlacement(hooks, true), false)
  assert.equal(testDesktopPlacement({ MM_TEST_HOOKS: '1' }, false), false)
  assert.equal(testWindowMode({ MONTAGE_USER_DATA: 'x', MM_TEST_WINDOW_MODE: 'foreground' }, false), null)
})

test('lane: MM_LANE wins, else worktree folder name', () => {
  assert.equal(testLane({}, 'C:\\Users\\nickh\\Projects\\montage-maker-dev'), 'A')
  assert.equal(testLane({}, 'C:\\Users\\nickh\\Projects\\montage-maker-laneb\\out'), 'B')
  assert.equal(testLane({}, 'C:\\Users\\nickh\\Projects\\montage-maker'), 'other')
  assert.equal(testLane({ MM_LANE: 'b' }, 'C:\\Users\\nickh\\Projects\\montage-maker-dev'), 'B')
})

test('desktop pick: lane mapping A=2, B=3, other=4 (0-based result)', () => {
  assert.equal(pickTestDesktop({ count: 4, current: 0, lane: 'A' }), 1)
  assert.equal(pickTestDesktop({ count: 4, current: 0, lane: 'B' }), 2)
  assert.equal(pickTestDesktop({ count: 4, current: 0, lane: 'other' }), 3)
})

test('desktop pick: never the current desktop, next free of 2-4, else background', () => {
  assert.equal(pickTestDesktop({ count: 4, current: 1, lane: 'A' }), 2)
  assert.equal(pickTestDesktop({ count: 4, current: 3, lane: 'other' }), 1)
  assert.equal(pickTestDesktop({ count: 2, current: 0, lane: 'B' }), 1) // Desktop 3 missing -> 4 missing -> 2
  assert.equal(pickTestDesktop({ count: 2, current: 1, lane: 'A' }), null) // owner on Desktop 2, nothing else of 2-4
  assert.equal(pickTestDesktop({ count: 1, current: 0, lane: 'A' }), null)
  assert.equal(pickTestDesktop({ count: 0, current: null, lane: 'A' }), null)
})

test('desktop pick: MM_TEST_DESKTOP override (1-based), ignored when invalid', () => {
  assert.equal(pickTestDesktop({ count: 4, current: 0, lane: 'A', override: '4' }), 3)
  assert.equal(pickTestDesktop({ count: 4, current: 1, lane: 'A', override: '1' }), 0)
  assert.equal(pickTestDesktop({ count: 4, current: 3, lane: 'A', override: '4' }), 1) // current -> next of 2-4
  assert.equal(pickTestDesktop({ count: 4, current: 0, lane: 'B', override: 'x' }), 2)
})

test('registry ids split into 16-byte records; GUID byte layout matches the registry', () => {
  const a = guidBytes('{aa509086-5ca9-4c25-8f95-589d3c07b48a}')
  assert.equal(a.toString('hex'), '869050aaa95c254c8f95589d3c07b48a')
  const b = guidBytes('a5cd92ff-29be-454c-8d04-d82879fb3f1b')
  const ids = splitDesktopIds(Buffer.concat([a, b, Buffer.alloc(3)]))
  assert.deepEqual(ids, [a.toString('hex'), b.toString('hex')])
})
