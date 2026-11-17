import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'
import { COMMANDS, commandById } from '../src/shared/commands'
import { PLAYER_COMMAND_IDS } from '../src/shared/player'
import { menuCommandIds } from '../src/shared/menuModel'
import { acceleratorId, parseAccelerator } from '../src/shared/accelerator'

const keysOf = (id: string): string[] => {
  const c = commandById(id)!
  return [c.shortcut, ...(c.also ?? [])].filter((t): t is string => t !== undefined).map((t) => acceleratorId(parseAccelerator(t)!))
}

test('player keys: none shared between two player commands', () => {
  const seen = new Map<string, string>()
  for (const id of PLAYER_COMMAND_IDS) {
    for (const k of keysOf(id)) {
      assert.equal(seen.get(k), undefined, `${id} and ${seen.get(k)} share a key`)
      seen.set(k, id)
    }
  }
})

test('player keys do not collide with any other command key (player keys are checked here although they are component-local)', () => {
  const player = new Set(PLAYER_COMMAND_IDS)
  const others = new Map<string, string>()
  for (const c of COMMANDS) {
    if (player.has(c.id)) continue
    // Keys that only exist inside other focused components (grid, timeline text) are not live while the player has focus.
    if (c.local && !c.scope) continue
    // Music Studio keys (scope music) are live only in the Music workspace, which has no media player (DAW-B9d).
    if (c.scope === 'music') continue
    // Video-timeline shuttle (scope video) is not live in the media player window (TL-keymap-ui).
    if (c.scope === 'video') continue
    // Piano keys are component-local and stop bubbling while its grid owns focus.
    // They cannot be live in a focused media player (including Combined Studio).
    if (c.scope === 'piano') { assert.equal(c.local, true); continue }
    // Match frame (and formerly Focus mode) shares F on purpose: the open player takes keys in the capture phase and stops them (MediaPlayer onKey), so F is fullscreen there.
    if (c.id === 'edit.matchFrame' || c.id === 'view.focusMode') continue
    for (const t of [c.shortcut, ...(c.also ?? [])]) {
      if (t === undefined) continue
      const acc = parseAccelerator(t)
      if (acc) others.set(acceleratorId(acc), c.id)
    }
  }
  for (const id of PLAYER_COMMAND_IDS) for (const k of keysOf(id)) assert.equal(others.get(k), undefined, `${id} collides with ${others.get(k)}`)
})

test('every player command is reachable: it has a key, a menu entry, or a button / context-menu entry in the player', () => {
  const inMenu = new Set(menuCommandIds())
  const src = readSource(new URL('../src/renderer/src/components/MediaPlayer.tsx', import.meta.url))
  for (const id of PLAYER_COMMAND_IDS) {
    if (keysOf(id).length > 0 || inMenu.has(id)) continue
    const name = id.slice('player.'.length)
    // The component offers it as a button or menu row: it runs the action by name (a bare action with no UI route would only be reachable by the palette).
    const routes = new RegExp(`(run|act|doAction)\\(\\s*['"]${id.replace('.', '\\.')}['"]|['"]${id.replace('.', '\\.')}['"]|actions\\.${name}\\b|\\b${name}:`).test(src)
    assert.ok(routes, `${id} has no key, menu entry or player UI route`)
  }
})

test('player isolation guards: lock closes the window and drops the queue; bounds are per profile folder and not kept in guest / decoy sessions', () => {
  const win = readSource(new URL('../src/main/playerWindow.ts', import.meta.url))
  const idx = readSource(new URL('../src/main/index.ts', import.meta.url))
  assert.ok(/onViewsClosed\(\(\) => \{[^}]*pending = null[^}]*settleAll/.test(win), 'locking drops the queue and answers waiting requests')
  assert.ok(win.includes("app.getPath('userData'), 'player-window.json'"), 'bounds live in the profile data folder')
  assert.ok(idx.includes('persist: () => !isGuestRole() && !inDecoy()'))
  assert.ok(/beforeLock: \(recordingFlushKey\) => \{[^}]*closeViews\(\)/.test(idx) && /locking: \(domains\) => \{[^}]*closeViews\(\)/.test(idx))
  // The saved file holds numbers and flags only: no path, title or queue.
  const shared = readSource(new URL('../src/shared/playerBounds.ts', import.meta.url))
  assert.ok(!/title|path|queue|file\b/i.test(shared.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')), 'saved bounds carry no media details')
})

test('Escape leaves fullscreen, compare and the queue panel before it closes the player', () => {
  const src = readSource(new URL('../src/renderer/src/components/MediaPlayer.tsx', import.meta.url))
  const start = src.indexOf('      close: () => {')
  const end = src.indexOf('onClose()', start)
  assert.ok(start >= 0 && end > start, 'could not find the close handler')
  const body = src.slice(start, end)
  assert.ok(/fullscreenElement/.test(body), 'Escape leaves fullscreen first')
  assert.ok(/setCmp\(null\)/.test(body), 'Escape leaves compare first')
  assert.ok(/setShowQueue\(false\)/.test(body), 'Escape closes the queue panel first')
  assert.ok(src.includes('pickOpen, showQueue]'), 'the action table is rebuilt when the queue panel toggles')
})
