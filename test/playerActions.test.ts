import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'
import { commandById } from '../src/shared/commands'
import { PLAYER_COMMAND_IDS, formatBytes } from '../src/shared/player'
import { PLAYER_ACTIONS, actionRefusal, markRange, parsePlayerAction, rangeText, rangeToClipTrim } from '../src/shared/playerActions'
import { mayInvoke, maySend } from '../src/main/windows'

const png = new Uint8Array([137, 80, 78, 71])
const base = { path: 'C:\\clips\\a.mp4', title: 'a.mp4', kind: 'video' }

test('parsePlayerAction accepts each action with what it needs and refuses the rest', () => {
  for (const action of PLAYER_ACTIONS) {
    const raw = action === 'captureFrame' || action === 'setThumbnail' ? { ...base, action, png } : action === 'sendRangeToTimeline' ? { ...base, action, range: { start: 1, end: 2 } } : { ...base, action }
    assert.equal(parsePlayerAction(raw)?.action, action, action)
  }
  assert.equal(parsePlayerAction({ ...base, action: 'captureFrame' }), null, 'a capture without a picture')
  assert.equal(parsePlayerAction({ ...base, action: 'deleteFile' }), null)
  assert.equal(parsePlayerAction({ ...base, action: 'addToProject', path: 'https://example.com/a.mp4' }), null)
  assert.equal(parsePlayerAction({ ...base, action: 'addToProject', path: 'C:\\notes.txt' }), null)
  assert.equal(parsePlayerAction({ action: 'addToProject', path: '' }), null)
  assert.equal(parsePlayerAction({ ...base, action: 'openInSplit', path: 'C:\\clips\\a.png' }), null, 'pictures do not go to Split / Trim')
  assert.deepEqual(parsePlayerAction({ ...base, action: 'openInSplit', range: { start: 2, end: 5 } })?.range, { start: 2, end: 5 })
  assert.equal(parsePlayerAction({ ...base, action: 'openInSplit', range: { start: 5, end: 2 } }), null)
  assert.equal(parsePlayerAction({ ...base, action: 'openInSplit', range: { start: -1, end: 2 } }), null)
  assert.equal(parsePlayerAction({ ...base, action: 'openInSplit', range: { start: 0, end: NaN } }), null)
  assert.equal(parsePlayerAction({ ...base, action: 'setThumbnail', png: new Uint8Array(0) }), null)
  assert.ok(parsePlayerAction({ action: 'showInLibrary', path: 'mmlib:0b7e5c2a-1111-4222-8333-444455556666.mp4', title: 'x' }), 'protected references are accepted (the editor decides)')
})

test('sendRangeToTimeline needs a range for video and sound, not for a picture; the range maps to whole frames inside the media', () => {
  assert.equal(parsePlayerAction({ ...base, action: 'sendRangeToTimeline' }), null)
  assert.equal(parsePlayerAction({ ...base, action: 'sendRangeToTimeline', path: 'C:\\a.mp3', range: { start: 1, end: 2 } })?.kind, 'audio')
  assert.equal(parsePlayerAction({ ...base, action: 'sendRangeToTimeline', path: 'C:\\a.png' })?.action, 'sendRangeToTimeline')
  assert.equal(actionRefusal('sendRangeToTimeline', 'video', true), null)
  assert.deepEqual(rangeToClipTrim({ start: 2, end: 5 }, 30, 60), { in: 2, duration: 3 })
  const t = rangeToClipTrim({ start: 1.016, end: 2.5 }, 25, 60)!
  assert.ok(Math.abs(t.in - 1.016) <= 1 / 25 && Math.abs(t.in + t.duration - 2.5) <= 1 / 25)
  assert.deepEqual(rangeToClipTrim({ start: 58, end: 90 }, 30, 60), { in: 58, duration: 2 }, 'kept inside the media')
  assert.equal(rangeToClipTrim({ start: 70, end: 90 }, 30, 60), null)
  assert.equal(rangeToClipTrim({ start: 1, end: 1.001 }, 30, 60), null, 'less than a frame is nothing')
  assert.equal(rangeToClipTrim({ start: 1, end: 2 }, 0), null)
})

test('Mark In / Out make a range kept inside the media', () => {
  assert.deepEqual(markRange(2, 9, 60), { start: 2, end: 9 })
  assert.deepEqual(markRange(9, 2, 60), { start: 2, end: 9 })
  assert.deepEqual(markRange(-3, 90, 60), { start: 0, end: 60 })
  assert.equal(markRange(null, 5, 60), null)
  assert.equal(markRange(5, 5, 60), null, 'an empty range is no range')
  assert.deepEqual(markRange(1, 2, NaN), { start: 1, end: 2 }, 'unknown duration (a stream) does not clamp')
  assert.equal(rangeText({ start: 12, end: 31 }), '0:12 – 0:31 (19 s)')
  assert.equal(rangeText({ start: 1, end: 3.5 }), '0:01 – 0:03 (2.5 s)')
  assert.equal(formatBytes(1536), '1.5 KB')
})

test('actions say why they cannot be used on this kind of item', () => {
  assert.equal(actionRefusal('openInSplit', 'image', false) !== null, true)
  assert.equal(actionRefusal('openInSplit', 'audio', false), null)
  assert.equal(actionRefusal('captureFrame', 'audio', false) !== null, true)
  assert.equal(actionRefusal('setThumbnail', 'video', false), null)
  assert.equal(actionRefusal('addToLibrary', 'video', true) !== null, true, 'a protected item is already in the Library')
  assert.equal(actionRefusal('addToLibrary', 'video', false), null)
})

test('every action has a registered command, handler and menu row; Mark In / Out and properties are player commands too', () => {
  const src = readSource(new URL('../src/renderer/src/components/MediaPlayer.tsx', import.meta.url))
  for (const a of PLAYER_ACTIONS) {
    const id = a === 'sendRangeToTimeline' ? 'player.sendRange' : `player.${a}`
    assert.ok(commandById(id), id)
    assert.ok(PLAYER_COMMAND_IDS.includes(id), id)
    assert.ok(commandById(id)!.handler.startsWith('MediaPlayer.actions.'), id)
    assert.ok(src.includes(`id: '${a}'`), `${a} is in the player's Actions menu`)
  }
  for (const id of ['player.markIn', 'player.markOut', 'player.properties']) assert.ok(commandById(id) && PLAYER_COMMAND_IDS.includes(id), id)
  assert.equal(commandById('player.markIn')!.shortcut, 'Shift+I')
  assert.equal(commandById('player.markOut')!.shortcut, 'Shift+O')
  assert.equal(commandById('player.captureFrame')!.shortcut, 'C')
})

test('the detached player may ask for an action but cannot answer one; the editor does the work', () => {
  assert.equal(mayInvoke('player', 'player:act'), true)
  assert.equal(mayInvoke('player', 'player:actDone'), false, 'only the editor answers')
  assert.equal(mayInvoke('editor', 'player:actDone'), true)
  assert.equal(maySend('player', 'player:act'), false)
  const main = readSource(new URL('../src/main/playerWindow.ts', import.meta.url))
  assert.ok(main.includes('parsePlayerAction(raw)'), 'main validates every request')
  assert.ok(main.includes('hooks.isLocked()'), 'a locked app answers nothing')
  assert.ok(main.includes("settleAll('Montage Maker locked.')"), 'closing the player window on lock settles waiting requests')
})

test('the editor runs each action through the operations the app already has (no second implementation)', () => {
  const s = readSource(new URL('../src/renderer/src/store/playerActions.ts', import.meta.url))
  assert.ok(s.includes('h.addAssets(') && s.includes('h.addFile('), 'add to project: Library add / the scan')
  assert.ok(s.includes('applyDropScope(') && s.includes('dropChoices(') && s.includes('scopeRefusal('), 'assign: the media-scope chooser and drop ops')
  assert.ok(s.includes('openSplitFile(') && s.includes('editSplit('), 'split / trim')
  assert.ok(s.includes('holdCapture('), 'capture frame')
  assert.ok(s.includes('window.api.setThumbnail('), 'thumbnail')
  assert.ok(s.includes('window.api.library.import('), 'add to library')
  assert.ok(s.includes("requestReveal('library'") && s.includes("requestReveal('project'"), 'show in')
  assert.ok(!/writeFile|unlink|rename\(/.test(s), 'originals are never written')
  const dock = readSource(new URL('../src/renderer/src/components/PlayerDock.tsx', import.meta.url))
  assert.ok(dock.includes('onAct(') && dock.includes('actDone('), 'the dock answers the detached window')
  assert.ok(dock.includes('onAction={runPlayerAction}'), 'the docked player calls the same runner directly')
  const win = readSource(new URL('../src/renderer/src/PlayerApp.tsx', import.meta.url))
  assert.ok(win.includes('window.api.player.act('), 'the detached player asks through main')
})

test('Library and Project Media lists honour a reveal request; encrypted Library items play (their path is null, their src is the reference)', () => {
  const lib = readSource(new URL('../src/renderer/src/components/LibraryView.tsx', import.meta.url))
  const media = readSource(new URL('../src/renderer/src/components/MediaLibrary.tsx', import.meta.url))
  assert.ok(lib.includes("useRevealRequest('library')") && media.includes("useRevealRequest('project')"))
  assert.ok(lib.includes('path: x.src'), 'a protected Library item has path null; double-click must use src')
})
