import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'
import { commandById } from '../src/shared/commands'
import {
  PLAYER_COMMAND_IDS,
  clampPan,
  describeMediaError,
  formatClock,
  neighbour,
  parsePlayerQueue,
  playerKind,
  playerQueueOf,
  queueFrom,
  seekTarget,
  stepSpeed,
  stepZoom
} from '../src/shared/player'
import { WindowRegistry, mayInvoke, maySend } from '../src/main/windows'
import { MAX_QUEUE, clearQueueExceptCurrent, enqueueItems, moveQueueItem, nextInQueue, parseQueueSync, playableItems, previousInQueue, removeQueueItem, type PlayerQueueState } from '../src/shared/player'

import { abLoopTarget, abRange, displayTitle, snapToFrame } from '../src/shared/player'

test('displayTitle never shows a content-hash file name', () => {
  assert.equal(displayTitle('Holiday cut.mp4', 'video'), 'Holiday cut.mp4')
  assert.equal(displayTitle('3f9a1c07d2b84e55a6c0b1d9e8f7a2c3.mp4', 'video'), 'Untitled video')
  assert.equal(displayTitle('0123456789abcdef.png', 'image'), 'Untitled picture')
  assert.equal(displayTitle('deadbeef.mp4', 'video'), 'deadbeef.mp4')
})

test('queueFrom keeps Library titles even when the path stem is a content hash (3511a3)', () => {
  const hashPath = 'C:\\\\lib\\\\3f9a1c07d2b84e55a6c0b1d9e8f7a2c3.mp4'
  const q = queueFrom(
    [
      { path: hashPath, title: 'clip1.mp4' },
      { path: 'C:\\\\lib\\\\aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.mp4', title: 'clip2.mp4' },
      { path: 'C:\\\\lib\\\\bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.mp4', title: 'clip3.mp4' }
    ],
    hashPath
  )!
  assert.deepEqual(
    q.items.map((it) => displayTitle(it.title, it.kind)),
    ['clip1.mp4', 'clip2.mp4', 'clip3.mp4']
  )
})

test('MP-3 A-B repeat: ranges from the marks (A only, A+B, B before A, end clamp)', () => {
  assert.deepEqual(abRange(2, null, 10), { start: 2, end: 10 }) // A only: to the end
  assert.deepEqual(abRange(2, 5, 10), { start: 2, end: 5 })
  assert.equal(abRange(5, 2, 10), null) // B before A is rejected
  assert.equal(abRange(5, 5, 10), null)
  assert.equal(abRange(null, 5, 10), null) // no A: nothing to repeat
  assert.deepEqual(abRange(2, 99, 10), { start: 2, end: 10 }) // B past the end is clamped
  assert.equal(abRange(10, null, 10), null) // A at the very end
  assert.equal(abRange(2, null, 0), null) // A only needs a known length
  assert.deepEqual(abRange(2, 5, 0), { start: 2, end: 5 })
})

test('MP-3 A-B repeat: the loop jump goes back to A on the frame grid once B is reached', () => {
  assert.equal(abLoopTarget(4.9, 2, 5, 25), null) // before B: keep playing
  assert.equal(abLoopTarget(5, 2, 5, 25), 2)
  assert.equal(abLoopTarget(5.04, 2, 5, 25), 2)
  assert.equal(abLoopTarget(7, 2, 5, 25), 2) // seeked past B: snaps back
  assert.equal(abLoopTarget(0.5, 2, 5, 25), null) // seeked before A: plays on to B
  assert.equal(abLoopTarget(5, 5, 2, 25), null) // B before A rejected
  assert.equal(abLoopTarget(5, null, 5, 25), null)
  assert.equal(abLoopTarget(5, 2, null, 25), null) // A only: the item's end handles it
  assert.equal(abLoopTarget(5, 2.03, 5, 25), snapToFrame(2.03, 25)) // fps rounding
  assert.ok(Math.abs((abLoopTarget(5, 2.03, 5, 25) as number) - 2.04) < 1e-9)
  assert.equal(abLoopTarget(5, 2, 5, 0), 2) // unknown fps counts as 30
  assert.equal(snapToFrame(1.01, 30), 1)
})

test('MP-3 A-B repeat: command and key are registered, player-only', () => {
  for (const id of ['player.abRepeat', 'player.clearMarks']) {
    assert.ok(PLAYER_COMMAND_IDS.includes(id), id)
    assert.ok(commandById(id)!.handler.startsWith('MediaPlayer.actions.'), id)
  }
  assert.equal(commandById('player.abRepeat')!.shortcut, 'A')
})

const mk = (n: number): PlayerQueueState => ({
  items: Array.from({ length: n }, (_, i) => ({ path: `C:\\m\\${i}.mp4`, title: `t${i}`, kind: 'video' as const })),
  index: 0
})
const titles = (q: PlayerQueueState | null): string[] => (q ? q.items.map((x) => x.title) : [])

test('MP-3 enqueue: end and play-next keep the current item; the cap holds', () => {
  const q = { ...mk(3), index: 1 }
  const add = playableItems([{ path: 'C:\\n\\a.mp3', title: 'a' }, { path: 'C:\\n\\b.exe' }, { path: null }])
  assert.equal(add.length, 1)
  const end = enqueueItems(q, add, 'end')
  assert.deepEqual(titles(end.queue), ['t0', 't1', 't2', 'a'])
  assert.equal(end.queue!.index, 1)
  const next = enqueueItems(q, add, 'next')
  assert.deepEqual(titles(next.queue), ['t0', 't1', 'a', 't2'])
  assert.equal(next.queue!.index, 1)
  assert.equal(enqueueItems(null, add, 'end').queue!.items.length, 1)
  const full = mk(MAX_QUEUE)
  assert.equal(enqueueItems(full, add, 'end').added, 0)
  assert.equal(enqueueItems(mk(MAX_QUEUE - 1), [...add, ...add], 'end').added, 1)
})

test('MP-3 move and remove keep the playing item playing', () => {
  const q = { ...mk(4), index: 1 }
  assert.deepEqual(moveQueueItem(q, 1, 3).index, 3) // the playing one moved
  assert.deepEqual(titles(moveQueueItem(q, 1, 3)), ['t0', 't2', 't3', 't1'])
  assert.equal(moveQueueItem(q, 0, 2).index, 0) // one from before to after: playing shifts up
  assert.equal(moveQueueItem(q, 3, 0).index, 2) // one from after to before: playing shifts down
  assert.equal(moveQueueItem(q, 0, 0), q)
  assert.equal(moveQueueItem(q, -1, 2), q)
  assert.equal(moveQueueItem(q, 0, 9), q)
  const r = removeQueueItem(q, 0)!
  assert.equal(r.index, 0)
  assert.equal(r.items[r.index].title, 't1')
  assert.equal(removeQueueItem(q, 1)!.items[1].title, 't2') // removing the playing one moves on to the next
  assert.equal(removeQueueItem({ ...mk(3), index: 2 }, 2)!.index, 1) // last one: falls back to the new last
  assert.equal(removeQueueItem(mk(1), 0), null)
  assert.deepEqual(titles(clearQueueExceptCurrent(q)), ['t1'])
})

test('MP-3 next/previous: repeat off stops at the ends, repeat all wraps', () => {
  assert.equal(nextInQueue(2, 3, { repeat: 'off', shuffle: false }).index, null)
  assert.equal(nextInQueue(0, 3, { repeat: 'off', shuffle: false }).index, 1)
  assert.equal(nextInQueue(2, 3, { repeat: 'all', shuffle: false }).index, 0)
  assert.equal(nextInQueue(0, 1, { repeat: 'all', shuffle: false }).index, 0)
  assert.equal(nextInQueue(0, 0, { repeat: 'all', shuffle: false }).index, null)
  assert.equal(previousInQueue(0, 3, 'off'), null)
  assert.equal(previousInQueue(0, 3, 'all'), 2)
  assert.equal(previousInQueue(0, 1, 'all'), null)
  assert.equal(previousInQueue(2, 3, 'off'), 1)
})

test('MP-3 shuffle plays every item once per round, then stops or starts a new round', () => {
  let seed = 7
  const rng = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (const repeat of ['off', 'all'] as const) {
    let index = 2
    let played = new Set<number>()
    const seen = [index]
    for (let k = 0; k < 4; k++) {
      const r = nextInQueue(index, 5, { repeat, shuffle: true, played, rng })
      assert.notEqual(r.index, null)
      assert.ok(!seen.includes(r.index!), 'no repeat inside a round')
      seen.push(r.index!)
      index = r.index!
      played = r.played
    }
    assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4])
    const end = nextInQueue(index, 5, { repeat, shuffle: true, played, rng })
    if (repeat === 'off') assert.equal(end.index, null)
    else {
      assert.notEqual(end.index, null)
      assert.notEqual(end.index, index) // a new round does not start with the item that just played
      assert.equal(end.played.size, 1)
    }
  }
  assert.equal(nextInQueue(0, 1, { repeat: 'all', shuffle: true }).index, 0)
})

test('MP-3 the player window can reorder and remove but never add files', () => {
  const cur = { ...mk(3), index: 0 }
  const ok = parseQueueSync({ items: [cur.items[2], cur.items[0]], index: 1 }, cur)!
  assert.deepEqual(titles(ok), ['t2', 't0'])
  const sneaky = parseQueueSync({ items: [{ path: 'C:\\secret\\x.mp4', title: 'x' }, cur.items[1]], index: 0 }, cur)!
  assert.deepEqual(titles(sneaky), ['t1'])
  assert.equal(parseQueueSync({ items: [{ path: 'C:\\secret\\x.mp4' }], index: 0 }, cur), null)
  assert.equal(parseQueueSync({ items: cur.items, index: 0 }, null), null)
})

test('MP-3 queue commands exist with keys, run in the player, and the window may sync but not enqueue', () => {
  for (const id of ['player.repeatAll', 'player.shuffle', 'player.queue']) assert.ok(PLAYER_COMMAND_IDS.includes(id) && commandById(id)!.shortcut, id)
  assert.ok(mayInvoke('player', 'player:sync'))
  assert.ok(!mayInvoke('player', 'player:enqueue'))
})

test('playerKind covers video, audio, GIF, animated WebP/stills; unknown types are refused', () => {
  assert.equal(playerKind('C:\\a\\clip.MP4'), 'video')
  assert.equal(playerKind('x.webm'), 'video')
  assert.equal(playerKind('x.flac'), 'audio')
  assert.equal(playerKind('x.gif'), 'gif')
  assert.equal(playerKind('x.webp'), 'image') // an animated WebP animates inside an <img>
  assert.equal(playerKind('mmlib:abc123.mp4'), 'video')
  assert.equal(playerKind('x.exe'), null)
  assert.equal(playerKind('noext'), null)
})

test('queue: the clicked item sets the start, unplayable items are skipped, the size is bounded', () => {
  const q = queueFrom([{ path: 'a.mp4' }, { path: 'b.txt' }, { path: 'c.png', title: 'C' }, { path: null }], 'c.png')!
  assert.deepEqual(q.items.map((i) => i.path), ['a.mp4', 'c.png'])
  assert.equal(q.index, 1)
  assert.equal(q.items[1].title, 'C')
  assert.equal(q.items[0].title, 'a.mp4')
  assert.equal(queueFrom([{ path: 'b.txt' }], 'b.txt'), null)
  assert.equal(playerQueueOf([])?.items, undefined)
  assert.equal(queueFrom(Array.from({ length: 900 }, (_, i) => ({ path: `f${i}.png` })), 'f0.png')!.items.length, 500)
})

test('parsePlayerQueue validates what a window sends', () => {
  assert.equal(parsePlayerQueue(null), null)
  assert.equal(parsePlayerQueue({ items: 'x' }), null)
  assert.equal(parsePlayerQueue({ items: [{ path: 'https://evil/x.mp4' }, { path: 5 }, { path: 'a.exe' }] }), null)
  const q = parsePlayerQueue({ items: [{ path: 'a.mp4', title: 'A' }, { path: 'b.mp3' }], index: 99 })!
  assert.equal(q.index, 1)
  assert.equal(q.items[1].kind, 'audio')
  assert.equal(parsePlayerQueue({ items: [{ path: 'a.mp4' }], index: -4 })!.index, 0)
})

test('speed, neighbours, seek, zoom and pan stay in range', () => {
  assert.equal(stepSpeed(1, 1), 1.25)
  assert.equal(stepSpeed(1, -1), 0.75)
  assert.equal(stepSpeed(0.25, -1), 0.25)
  assert.equal(stepSpeed(4, 1), 4)
  assert.equal(neighbour(0, 3, -1), null)
  assert.equal(neighbour(2, 3, 1), null)
  assert.equal(neighbour(1, 3, 1), 2)
  assert.equal(seekTarget(-3, 10), 0)
  assert.equal(seekTarget(99, 10), 10)
  assert.equal(seekTarget(NaN, 10), 0)
  assert.equal(seekTarget(5, Infinity), 5)
  assert.equal(stepZoom(1, -1), 1)
  assert.equal(stepZoom(8, 1), 8)
  assert.deepEqual(clampPan({ x: 999, y: -999 }, 2, { w: 400, h: 200 }), { x: 200, y: -100 })
  assert.deepEqual(clampPan({ x: 50, y: 50 }, 1, { w: 400, h: 200 }), { x: 0, y: 0 })
})

test('formatClock and error texts', () => {
  assert.equal(formatClock(5.9), '0:05')
  assert.equal(formatClock(754), '12:34')
  assert.equal(formatClock(3723), '1:02:03')
  assert.equal(formatClock(NaN), '0:00')
  assert.match(describeMediaError(3, 'video', false), /damaged/)
  assert.match(describeMediaError(4, 'video', false), /missing|not supported/)
  assert.match(describeMediaError(4, 'video', true), /locked/)
  assert.match(describeMediaError(4, 'image', false), /picture/)
})

test('every player command is registered with a handler name; keys sit on COMMANDS, not in the component', () => {
  for (const id of PLAYER_COMMAND_IDS) {
    const d = commandById(id)
    assert.ok(d, id)
    assert.ok(d!.handler.startsWith('MediaPlayer.actions.'), id)
  }
  assert.ok(commandById('player.openFile') && !commandById('player.openFile')!.local)
  const src = readSource(new URL('../src/renderer/src/components/MediaPlayer.tsx', import.meta.url))
  // The component builds its key table from COMMANDS and runs actions named after the command ids.
  assert.ok(src.includes("COMMANDS.filter((c) => c.id.startsWith('player.')"))
  for (const id of PLAYER_COMMAND_IDS) {
    const name = id.slice('player.'.length)
    assert.ok(new RegExp(`\\b${name}\\b`).test(src), `${id} has no action ${name}`)
  }
})

test('the detached player window may only fetch its queue, theme, a preview copy and a probe', () => {
  for (const ch of ['player:take', 'player:probe', 'appearance:get', 'preview:peekProxy']) assert.equal(mayInvoke('player', ch), true, ch)
  for (const ch of ['player:detach', 'library:snapshot', 'project:save', 'settings:get', 'session:unlock', 'shell:showItem', 'media:pickFiles']) assert.equal(mayInvoke('player', ch), false, ch)
  assert.equal(maySend('player', 'replica:intent'), false)
  assert.equal(mayInvoke('editor', 'player:detach'), true)
  const r = new WindowRegistry<string>()
  r.register(1, 'editor', 'editor')
  r.register(2, 'player', 'player')
  // Theme and lock messages reach the player; editor-only messages (the project, the clock) do not.
  assert.deepEqual(r.targets('all'), ['editor', 'player'])
  assert.deepEqual(r.targets('editor'), ['editor'])
  assert.deepEqual(r.targets('views'), [])
})

test('locking destroys the player window, and Library / Project Media double-click plays while Reveal stays a menu command', () => {
  const guard = readSource(new URL('../src/main/ipcGuard.ts', import.meta.url))
  assert.ok(/\['workspace', 'monitor', 'player', 'pictureOutput'\]/.test(guard))
  const lib = readSource(new URL('../src/renderer/src/components/LibraryView.tsx', import.meta.url))
  assert.ok(lib.includes('playFromList('))
  assert.ok(lib.includes("label: 'Show in Explorer'"), 'Reveal in File Explorer is still a separate command')
  assert.ok(!/open: \(a: AssetView\) => \{[^}]*showItem/.test(lib), 'double-click no longer reveals')
  const media = readSource(new URL('../src/renderer/src/components/MediaLibrary.tsx', import.meta.url))
  assert.ok(media.includes(': h.play(item.id))'), 'plain double-click still plays (Alt+double-click opens the source monitor)')
  const dock = readSource(new URL('../src/renderer/src/components/PlayerDock.tsx', import.meta.url))
  assert.ok(dock.includes('closePlayer()') && dock.includes('onLocked'))
  const win = readSource(new URL('../src/main/playerWindow.ts', import.meta.url))
  assert.ok(win.includes('isProtectedPath(file)'), 'protected files are never probed (that would decrypt them to disk)')
})
