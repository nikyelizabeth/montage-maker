// CE-keyboard-first: every action of the 1.6.17 editing release is a registry command (so Ctrl K reaches it),
// and every key shared between local commands is a documented focus-group resolution.
import test from 'node:test'
import assert from 'node:assert/strict'
import { COMMANDS, commandById } from '../src/shared/commands.ts'
import { acceleratorId, parseAccelerator } from '../src/shared/accelerator.ts'

/** Release actions → registry command ids (the keyboard-only walk uses these). */
const RELEASE_ACTIONS: Record<string, string> = {
  'mark source In': 'source.markIn',
  'mark source Out': 'source.markOut',
  'clear source marks': 'source.clearMarks',
  'create subclip': 'source.makeSubclip',
  'mark program In': 'timeline.markProgramIn',
  'mark program Out': 'timeline.markProgramOut',
  'clear program marks': 'timeline.clearProgramMarks',
  'insert edit': 'timeline.insert',
  'overwrite edit': 'timeline.overwrite',
  'replace edit': 'timeline.replace',
  'fit to fill': 'timeline.fitToFill',
  'trim mode': 'trimMode.toggle',
  'trim ripple': 'trimMode.ripple',
  'trim roll': 'trimMode.roll',
  'trim slip': 'trimMode.slip',
  'trim slide': 'trimMode.slide',
  'trim dynamic back': 'trimMode.runBack',
  'trim dynamic stop': 'trimMode.runStop',
  'trim dynamic forward': 'trimMode.runForward',
  'J cut': 'jl.toggleJ',
  'L cut': 'jl.toggleL',
  'disable clip': 'timeline.disableClip',
  'match frame': 'edit.matchFrame',
  'reverse match frame': 'edit.reverseMatchFrame',
  'add marker': 'timeline.addMarker',
  'next marker': 'timeline.nextMarker',
  'previous marker': 'timeline.prevMarker',
  'lock track': 'timeline.laneLock',
  'sync lock': 'timeline.laneSyncLock',
  'edit index': 'timeline.editIndex',
  'open source monitor': 'media.openSourceMonitor',
  'shuttle back': 'playback.shuttleBack',
  'shuttle stop': 'playback.shuttleStop',
  'shuttle forward': 'playback.shuttleForward',
  undo: 'edit.undo'
}

test('every release editing action is a registry command with a label and a description', () => {
  for (const [action, id] of Object.entries(RELEASE_ACTIONS)) {
    const c = commandById(id)
    assert.ok(c, `${action}: ${id} missing from the registry`)
    assert.ok(c.label.length > 0 && c.description.length > 0, id)
  }
})

/**
 * Local commands share keys by design; the focus owner decides. Anything new that shares a key must be added here
 * with the written resolution, so a silent conflict cannot slip in.
 */
const SHARED_KEY_RESOLUTIONS: Record<string, string> = {
  ',': 'source monitor / timeline: insert; trim mode: 1 frame earlier; media player: previous frame (focus owner wins)',
  '.': 'source monitor / timeline: overwrite; trim mode: 1 frame later; media player: next frame (focus owner wins)',
  J: 'video-scope shuttle back; trim mode dynamic back only while trim mode is on (capture handler)',
  K: 'video-scope shuttle stop; trim mode dynamic stop only while trim mode is on',
  L: 'video-scope shuttle forward; trim mode dynamic forward only while on; media player loop while the player has focus',
  I: 'source monitor: mark source In when it has focus; timeline: mark program In',
  O: 'source monitor: mark source Out when it has focus; timeline: mark program Out',
  X: 'source monitor: clear source marks; media player: stop (focus owner wins)',
  M: 'timeline: add marker; media player: mute (focus owner wins)',
  'Shift+S': 'media player: shuffle only (listed once)',
  B: 'trim mode: ripple tool only while on',
  Tab: 'trim mode: switch side only while on',
  Space: 'media player and preview play/pause (focus owner wins)',
  Delete: 'timeline Lift; Music Studio clips / piano roll notes only when that studio or editor has focus',
  S: 'timeline split; Music Studio split clip only in the music studio (scope/focus owner)',
  'Mod+D': 'timeline duplicate; Music Studio duplicate clip (studio focus owner)',
  ArrowLeft: 'media player seek / piano roll move: each only while that component has focus',
  ArrowRight: 'media player seek / piano roll move: each only while that component has focus',
  ArrowUp: 'media player volume / piano roll pitch: each only while that component has focus',
  ArrowDown: 'media player volume / piano roll pitch: each only while that component has focus',
  'Mod+A': 'timeline select all; piano roll select all (editor focus owner)',
  C: 'timeline blade tool; media player capture frame (focus owner wins)',
  V: 'timeline disable clip; media player fit (focus owner wins)',
  'Shift+L': 'J/L cut (timeline selection); media player compare layout (focus owner wins)',
  N: 'trim roll tool only while trim mode is on; media player next item (focus owner wins)'
}

test('shared local keys are each a documented focus resolution', () => {
  const byKey = new Map<string, string[]>()
  for (const c of COMMANDS) {
    if (!c.local) continue
    for (const text of [c.shortcut, ...(c.also ?? [])]) {
      if (text === undefined) continue
      const acc = parseAccelerator(text)
      if (!acc) continue
      const k = acceleratorId(acc)
      byKey.set(k, [...(byKey.get(k) ?? []), c.id])
    }
  }
  const documented = new Set(Object.keys(SHARED_KEY_RESOLUTIONS).map((t) => acceleratorId(parseAccelerator(t.replace('_also', '')) ?? parseAccelerator('F24')!)))
  const undocumented: string[] = []
  for (const [k, ids] of byKey) if (ids.length > 1 && !documented.has(k)) undocumented.push(`${k}: ${ids.join(', ')}`)
  assert.deepEqual(undocumented, [], 'document the focus resolution in SHARED_KEY_RESOLUTIONS')
})

test('the source monitor keys are rebindable commands, not hard-coded', () => {
  for (const id of ['source.markIn', 'source.markOut', 'source.clearMarks']) assert.ok(commandById(id)?.shortcut, id)
  assert.equal(commandById('source.makeSubclip')?.shortcut, undefined, 'subclip is Ctrl K + menu (no default key)')
})
