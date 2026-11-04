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
  assert.ok(/\['workspace', 'monitor', 'player'\]/.test(guard))
  const lib = readSource(new URL('../src/renderer/src/components/LibraryView.tsx', import.meta.url))
  assert.ok(lib.includes('playFromList('))
  assert.ok(lib.includes("label: 'Show in Explorer'"), 'Reveal in File Explorer is still a separate command')
  assert.ok(!/open: \(a: AssetView\) => \{[^}]*showItem/.test(lib), 'double-click no longer reveals')
  const media = readSource(new URL('../src/renderer/src/components/MediaLibrary.tsx', import.meta.url))
  assert.ok(media.includes('onDoubleClick={() => h.play(item.id)}'))
  const dock = readSource(new URL('../src/renderer/src/components/PlayerDock.tsx', import.meta.url))
  assert.ok(dock.includes('closePlayer()') && dock.includes('onLocked'))
  const win = readSource(new URL('../src/main/playerWindow.ts', import.meta.url))
  assert.ok(win.includes('isProtectedPath(file)'), 'protected files are never probed (that would decrypt them to disk)')
})
