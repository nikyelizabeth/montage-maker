// CE-slowmo-conform CP1: SPEED_MIN stays 0.25 for manual speed; Remap.conform unlocks CONFORM_SPEED_MIN.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  clampConformSpeed,
  clampSpeed,
  clipSpeed,
  CONFORM_SPEED_MIN,
  SPEED_MAX,
  SPEED_MIN,
  speedBadge
} from '../src/shared/montage/speed'

test('manual clamp stays 0.25..4 (conform 240→24 = 0.1 would otherwise be raised)', () => {
  assert.equal(SPEED_MIN, 0.25)
  assert.equal(SPEED_MAX, 4)
  assert.equal(CONFORM_SPEED_MIN, 0.05)
  assert.equal(clampSpeed(0.1), SPEED_MIN)
  assert.equal(clampSpeed(9), SPEED_MAX)
  assert.equal(clampConformSpeed(0.1), 0.1)
  assert.equal(clampConformSpeed(0.01), CONFORM_SPEED_MIN)
  assert.equal(clampConformSpeed(240 / 24), SPEED_MAX) // 10× is above max (conform is slow-mo only)
  assert.equal(clampConformSpeed(24 / 240), 0.1)
})

test('clipSpeed honours conform flag; without it SPEED_MIN still applies', () => {
  assert.equal(clipSpeed({ speed: 0.1 }), SPEED_MIN)
  assert.equal(clipSpeed({ speed: 0.1, conform: true }), 0.1)
  assert.equal(clipSpeed({ speed: 24 / 120, conform: true }), 0.2)
  assert.equal(clipSpeed({ speed: 0.1, conform: true, freeze: true }), 1)
  assert.equal(clipSpeed({}), 1)
})

test('speedBadge marks conformed clips', () => {
  assert.equal(speedBadge({ speed: 0.2, conform: true }), 'Conform 0.2×')
  assert.equal(speedBadge({ speed: 0.5 }), '0.5×')
  assert.equal(speedBadge({}), '')
})
