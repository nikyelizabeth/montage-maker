import { test } from 'node:test'
import assert from 'node:assert/strict'
import { COMMANDS, commandById } from '../src/shared/commands'
import { PLAYER_COMMAND_IDS, type PlayerItem } from '../src/shared/player'
import { compareCandidates, compareRefusal, getSessionWipe, holdTime, nudgeWipe, setSessionWipe, sizeNote, syncDrift, wipeFromPointer, wipeGeometry } from '../src/shared/playerCompare'

test('syncDrift: corrects only when more than one frame apart', () => {
  assert.deepEqual(syncDrift(1, 1, 25), { drift: 0, correct: false })
  assert.equal(syncDrift(1, 1.03, 25).correct, false) // 0.03 s < 0.04 s
  assert.equal(syncDrift(1, 1.05, 25).correct, true)
  assert.equal(syncDrift(1.05, 1, 25).correct, true)
  assert.equal(syncDrift(2, 2.04, 25).correct, false) // exactly one frame is still fine
  assert.equal(syncDrift(1, 1.02, 60).correct, true) // one frame at 60 fps is 0.0167 s
  assert.equal(syncDrift(1, 1.03, null).correct, false) // 30 fps when unknown
  assert.equal(syncDrift(1, 1.04, undefined).correct, true)
  assert.ok(Math.abs(syncDrift(3, 3.5, 30).drift - 0.5) < 1e-9)
  assert.equal(syncDrift(NaN, 1, 30).correct, false)
})

test('holdTime: the shorter side holds its last frame', () => {
  assert.equal(holdTime(2, 10), 2)
  assert.ok(holdTime(12, 10) < 10 && holdTime(12, 10) > 9.99)
  assert.equal(holdTime(-1, 10), 0)
  assert.equal(holdTime(5, null), 5)
  assert.equal(holdTime(5, 0), 5)
})

test('wipe geometry: pointer, clamp, nudge, clip', () => {
  assert.equal(wipeFromPointer(150, 100, 200), 0.25)
  assert.equal(wipeFromPointer(0, 100, 200), 0)
  assert.equal(wipeFromPointer(900, 100, 200), 1)
  assert.equal(wipeFromPointer(5, 0, 0), 0.5)
  assert.equal(nudgeWipe(0.5, 1), 0.52)
  assert.equal(nudgeWipe(0.5, -1, true), 0.495)
  assert.equal(nudgeWipe(0.99, 1), 1)
  assert.equal(nudgeWipe(0.01, -1), 0)
  assert.deepEqual(wipeGeometry(0.25), { percent: 25, clip: 'inset(0 0 0 25%)' })
  assert.deepEqual(wipeGeometry(2), { percent: 100, clip: 'inset(0 0 0 100%)' })
  assert.deepEqual(wipeGeometry(NaN), { percent: 50, clip: 'inset(0 0 0 50%)' })
})

test('the wipe position lives in memory for the session only', () => {
  setSessionWipe(0.3)
  assert.equal(getSessionWipe(), 0.3)
  setSessionWipe(7)
  assert.equal(getSessionWipe(), 1)
  setSessionWipe(0.5)
})

const it = (path: string, kind: PlayerItem['kind']): PlayerItem => ({ path, title: path, kind })

test('candidates exclude A, sounds and the same file; refusals are plain', () => {
  const items = [it('a.mp4', 'video'), it('b.mp4', 'video'), it('c.mp3', 'audio'), it('d.png', 'image'), it('a.mp4', 'video')]
  assert.deepEqual(compareCandidates(items, 0).map((c) => c.at), [1, 3])
  assert.equal(compareRefusal(items[2]), 'Compare is for videos, GIFs and pictures.')
  assert.equal(compareRefusal(items[0]), null)
  assert.match(compareRefusal(items[0], false) ?? '', /Unlock/)
  assert.ok(compareRefusal(undefined))
})

test('sizeNote only when the sizes differ', () => {
  assert.equal(sizeNote({ w: 1920, h: 1080 }, { w: 1920, h: 1080 }), null)
  assert.equal(sizeNote(null, { w: 1, h: 1 }), null)
  assert.match(sizeNote({ w: 1920, h: 1080 }, { w: 1280, h: 720 }) ?? '', /1920 × 1080.*1280 × 720/)
})

test('compare commands are declared, keyed and answered by the player', () => {
  for (const id of ['player.compare', 'player.compareLayout', 'player.compareAudio']) {
    assert.ok(commandById(id), id)
    assert.ok(PLAYER_COMMAND_IDS.includes(id), id)
  }
  const keys = COMMANDS.filter((c) => c.id.startsWith('player.') && c.shortcut).map((c) => c.shortcut)
  assert.equal(new Set(keys).size, keys.length, 'no two player commands share a key')
})
