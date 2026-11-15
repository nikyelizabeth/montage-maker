/**
 * REACH-22: Advanced Player commands stay in the Media menu + command registry;
 * Share review link is not a fake command (stays dark until a real backend exists).
 * Binding-version notify keeps resolveMenu in sync after MediaPlayer mounts.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandById, COMMANDS } from '../src/shared/commands'
import { menuCommandIds } from '../src/shared/menuModel'
import { PLAYER_COMMAND_IDS } from '../src/shared/player'
import {
  clearCommands,
  getBindingsVersion,
  registerCommands,
  subscribeBindings
} from '../src/renderer/src/store/commands'
import { resolveMenu } from '../src/renderer/src/store/menuItems'
import type { CommandContext } from '../src/shared/commands'

const ADVANCED = [
  'player.queue',
  'player.repeatAll',
  'player.shuffle',
  'player.abRepeat',
  'player.audioTrack',
  'player.subtitles',
  'player.compare',
  'player.compareLayout',
  'player.compareAudio',
  'player.open',
  'player.openFile'
] as const

const ctx: CommandContext = {
  locked: false,
  projectLocked: false,
  projectProtected: false,
  projectEncrypted: false,
  windowsOpen: false,
  workspace: 'player',
  capabilities: { assistant: false, aiModels: false }
}

test('REACH-22: Advanced Player commands are registered and in PLAYER_COMMAND_IDS / Media menu', () => {
  const menu = new Set(menuCommandIds())
  for (const id of ADVANCED) {
    const c = commandById(id)
    assert.ok(c, id)
    assert.ok(PLAYER_COMMAND_IDS.includes(id) || id === 'player.open' || id === 'player.openFile', id)
    assert.ok(menu.has(id), `${id} must appear in the menu model`)
  }
})

test('REACH-22: no player.share / Share review link command (intentionally dark)', () => {
  assert.equal(commandById('player.share'), undefined)
  assert.equal(commandById('player.shareReview'), undefined)
  assert.equal(commandById('player.shareReviewLink'), undefined)
  assert.ok(!COMMANDS.some((c) => /share review/i.test(c.label) || /review link/i.test(c.label)))
  assert.ok(!menuCommandIds().some((id) => /share/i.test(id) && id.startsWith('player.')))
})

test('REACH-22: binding notify + resolveMenu shows Compare after player handlers mount', () => {
  clearCommands()
  const before = getBindingsVersion()
  let ticks = 0
  const offSub = subscribeBindings(() => {
    ticks += 1
  })
  const mediaNodes = [
    { command: 'player.open' },
    {
      submenu: 'Compare',
      items: [{ command: 'player.compare' }, { command: 'player.compareLayout' }, { command: 'player.compareAudio' }]
    }
  ]
  // App always binds open; Compare stays empty until MediaPlayer registers.
  const offOpen = registerCommands({
    'player.open': { run: () => undefined }
  })
  const empty = resolveMenu(mediaNodes, { ctx })
  assert.ok(empty.some((i) => i.label === 'Media Player' || i.label?.includes?.('Media Player') || !!i.onSelect))
  assert.ok(!empty.some((i) => i.label === 'Compare' && Array.isArray(i.items)))

  const offPlayer = registerCommands(
    Object.fromEntries(['player.compare', 'player.compareLayout', 'player.compareAudio'].map((id) => [id, { run: () => undefined }]))
  )
  assert.ok(getBindingsVersion() > before)
  assert.ok(ticks >= 1)
  const filled = resolveMenu(mediaNodes, { ctx })
  const compare = filled.find((i) => i.label === 'Compare')
  assert.ok(compare?.items?.length === 3, JSON.stringify(filled.map((i) => i.label)))
  offPlayer()
  offOpen()
  offSub()
  clearCommands()
})
