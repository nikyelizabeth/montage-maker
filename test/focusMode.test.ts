import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toggleFocus, type FocusState } from '../src/shared/focusMode'
import { COMMANDS, validateCommands } from '../src/shared/commands'

const start: FocusState = { hidden: { left: false, right: true, bottom: false }, mixerOpen: true, saved: null }

test('focus mode hides all regions and the mixer', () => {
  const f = toggleFocus(start)
  assert.deepEqual(f.hidden, { left: true, right: true, bottom: true })
  assert.equal(f.mixerOpen, false)
  assert.ok(f.saved)
})

test('second press restores the exact previous layout', () => {
  const back = toggleFocus(toggleFocus(start))
  assert.deepEqual(back.hidden, start.hidden)
  assert.equal(back.mixerOpen, true)
  assert.equal(back.saved, null)
})

test('focus mode is a registered command with no key conflict', () => {
  const c = COMMANDS.find((x) => x.id === 'view.focusMode')
  assert.ok(c)
  assert.equal(c.shortcut, 'Shift+F')
  assert.equal(c.scope, 'video')
  assert.deepEqual(validateCommands(), [])
})
