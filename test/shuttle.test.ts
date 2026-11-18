import test from 'node:test'
import assert from 'node:assert/strict'
import { commandById, COMMANDS } from '../src/shared/commands'
import { commandForKey, KEYMAP_FILE_PRESETS, shortcutTable } from '../src/shared/shortcuts'
import { acceleratorId } from '../src/shared/accelerator'
import { KEYMAP_PRESETS, findConflicts, applyOverlay } from '../src/renderer/src/store/keymap'
import { nextShuttle, resetShuttleForTests, setShuttleKHeld } from '../src/renderer/src/store/shuttle'

const ev = (key: string) => ({ key, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false })

test('shuttle commands: J/K/L video scope; keyframe off bare K', () => {
  assert.equal(commandById('playback.shuttleBack')?.shortcut, 'J')
  assert.equal(commandById('playback.shuttleStop')?.shortcut, 'K')
  assert.equal(commandById('playback.shuttleForward')?.shortcut, 'L')
  assert.equal(commandById('playback.shuttleBack')?.scope, 'video')
  assert.equal(commandById('timeline.addKeyframe')?.shortcut, 'Mod+Alt+K')
})

test('dialog presets include all five file presets including page-timeline', () => {
  const ids = new Set(KEYMAP_PRESETS.map((p) => p.id))
  for (const p of KEYMAP_FILE_PRESETS) assert.ok(ids.has(p.id), p.id)
  assert.ok(ids.has('page-timeline'))
  assert.ok(ids.has('pro-audio'))
  assert.ok(ids.has('session-loop'))
})

test('default map: no accelerator conflicts with shuttle', () => {
  assert.deepEqual(findConflicts(applyOverlay(COMMANDS, {})), [])
})

test('video studio: J/K/L dispatch shuttle; typing and music studio do not', () => {
  const table = shortcutTable()
  const video = { typing: false, unlocked: true, studio: 'video' as const }
  assert.equal(commandForKey(ev('j'), 'win32', video, undefined, table), 'playback.shuttleBack')
  assert.equal(commandForKey(ev('k'), 'win32', video, undefined, table), 'playback.shuttleStop')
  assert.equal(commandForKey(ev('l'), 'win32', video, undefined, table), 'playback.shuttleForward')
  assert.equal(commandForKey(ev('j'), 'win32', { typing: true, unlocked: true, studio: 'video' }, undefined, table), null)
  assert.equal(commandForKey(ev('l'), 'win32', { typing: false, unlocked: true, studio: 'music' }, undefined, table), 'music.loopToggle')
})

test('nextShuttle: accelerate, stop, reverse, K-held frame step', () => {
  resetShuttleForTests()
  const stopped = { playing: false, dir: 1 as const, rate: 1 }
  assert.deepEqual(nextShuttle('l', stopped, false), { type: 'play', dir: 1, rate: 1 })
  assert.deepEqual(nextShuttle('l', { playing: true, dir: 1, rate: 1 }, false), { type: 'play', dir: 1, rate: 2 })
  assert.deepEqual(nextShuttle('l', { playing: true, dir: 1, rate: 2 }, false), { type: 'play', dir: 1, rate: 4 })
  assert.deepEqual(nextShuttle('k', { playing: true, dir: 1, rate: 4 }, false), { type: 'pause' })
  assert.deepEqual(nextShuttle('j', stopped, false), { type: 'play', dir: -1, rate: 1 })
  assert.deepEqual(nextShuttle('j', { playing: true, dir: -1, rate: 1 }, false), { type: 'play', dir: -1, rate: 2 })
  // Opposite key slows then flips
  assert.deepEqual(nextShuttle('l', { playing: true, dir: -1, rate: 2 }, false), { type: 'play', dir: -1, rate: 1 })
  assert.deepEqual(nextShuttle('l', { playing: true, dir: -1, rate: 1 }, false), { type: 'play', dir: 1, rate: 1 })
  setShuttleKHeld(true)
  assert.deepEqual(nextShuttle('j', { playing: true, dir: 1, rate: 1 }), { type: 'step', frames: -1 })
  assert.deepEqual(nextShuttle('l', { playing: false, dir: 1, rate: 1 }), { type: 'step', frames: 1 })
  resetShuttleForTests()
})

test('L1: setShuttleKHeld is the only way to latch frame-step; reset clears it (command must not latch)', () => {
  resetShuttleForTests()
  // Without a prior setShuttleKHeld(true) (which PreviewPlayer only does on physical K keydown),
  // nextShuttle uses the module flag and must shuttle, not frame-step — same as menu/automation shuttleStop.
  assert.deepEqual(nextShuttle('j', { playing: true, dir: 1, rate: 1 }), { type: 'play', dir: -1, rate: 1 })
  setShuttleKHeld(true)
  assert.deepEqual(nextShuttle('j', { playing: true, dir: 1, rate: 1 }), { type: 'step', frames: -1 })
  setShuttleKHeld(false) // blur / keyup / visibilitychange
  assert.deepEqual(nextShuttle('l', { playing: false, dir: 1, rate: 1 }), { type: 'play', dir: 1, rate: 1 })
  resetShuttleForTests()
})

test('shortcut table: shuttle ids are bound once', () => {
  const seen = new Map<string, string>()
  for (const { id, acc } of shortcutTable()) {
    if (!id.startsWith('playback.shuttle')) continue
    const k = acceleratorId(acc)
    assert.equal(seen.get(k), undefined, `duplicate ${k}`)
    seen.set(k, id)
  }
  assert.equal(seen.size, 3)
})
