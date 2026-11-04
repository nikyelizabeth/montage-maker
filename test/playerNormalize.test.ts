import { test } from 'node:test'
import assert from 'node:assert/strict'
import { commandById } from '../src/shared/commands'
import { PLAYER_COMMAND_IDS, gainText, normalizeGain } from '../src/shared/player'

test('normalizeGain: moves toward the target and clamps to ±12 dB', () => {
  assert.equal(normalizeGain(-22, -16, null), 6)
  assert.equal(normalizeGain(-10, -16, null), -6)
  assert.equal(normalizeGain(-40, -16, null), 12)
  assert.equal(normalizeGain(-5, -16, null), -11)
  assert.equal(normalizeGain(5, -16, null), -12)
  assert.equal(normalizeGain(-16, -16, null), 0)
})

test('normalizeGain: never boosts a peak past the -1 dB ceiling, still allows cuts', () => {
  assert.equal(normalizeGain(-26, -16, -4), 3) // wants +10, the peak allows +3
  assert.equal(normalizeGain(-26, -16, -0.5), 0) // already above the ceiling: no boost
  assert.equal(normalizeGain(-10, -16, 0), -6) // a cut is always fine
  assert.equal(normalizeGain(-20, -16, -30), 4)
})

test('normalizeGain: unusable measures leave the sound alone', () => {
  assert.equal(normalizeGain(null, -16, -3), 0)
  assert.equal(normalizeGain(Number.NaN, -16, null), 0)
  assert.equal(normalizeGain(-20, Number.NaN, null), 0)
  assert.equal(Object.is(normalizeGain(-16, -16, null), 0), true) // never -0
})

test('gainText', () => {
  assert.equal(gainText(3.2), '+3.2 dB')
  assert.equal(gainText(-6), '−6.0 dB')
  assert.equal(gainText(0), '0.0 dB')
})

test('commands: player.normalize is declared, keyed and handled by the player', () => {
  const c = commandById('player.normalize')!
  assert.ok(c.shortcut)
  assert.ok(PLAYER_COMMAND_IDS.includes('player.normalize'))
})
