import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shortStripName } from '../src/renderer/src/components/music/Mixer'

test('POLISH-DAW-G2 U1: linked output strip names stay distinguishable when shortened', () => {
  assert.equal(shortStripName('Lead Output 2', 14), 'Lead…Out 2')
  assert.equal(shortStripName('Lead Output 3', 14), 'Lead…Out 3')
  assert.notEqual(shortStripName('Lead Output 2', 14), shortStripName('Lead Output 3', 14))
  assert.equal(shortStripName('Kick', 14), 'Kick')
  assert.equal(shortStripName('Very Long Instrument Name Without Output', 14).endsWith('…'), true)
})
