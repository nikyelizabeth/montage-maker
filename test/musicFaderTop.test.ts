import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FADER_MAX_DB, dbToFader, faderToDb } from '../src/shared/musicUi'

test('MX-1b2 fader top: default stays +6 dB with unity at 0.75 of the travel', () => {
  assert.equal(FADER_MAX_DB, 6)
  assert.equal(faderToDb(1), 6)
  assert.equal(dbToFader(0), 0.75)
  assert.equal(faderToDb(0.75), 0)
})

test('MX-1b2 fader top: +12 dB option keeps unity at the same position and reaches +12 at the top', () => {
  assert.equal(dbToFader(0, 12), dbToFader(0))
  assert.equal(faderToDb(0.75, 12), 0)
  assert.equal(faderToDb(1, 12), 12)
  assert.equal(dbToFader(12, 12), 1)
  assert.equal(dbToFader(99, 12), 1)
  // below unity is identical for both tops
  for (const p of [0.1, 0.4, 0.6, 0.74]) assert.equal(faderToDb(p, 12), faderToDb(p, 6))
  // round trip above unity
  for (const db of [0.5, 3, 6, 9.5, 12]) assert.ok(Math.abs(faderToDb(dbToFader(db, 12), 12) - db) < 1e-9, String(db))
  // a +9 dB level sits lower on the +12 travel than on the +6 travel (where it is clamped to the top)
  assert.ok(dbToFader(9, 12) < dbToFader(9, 6))
})
