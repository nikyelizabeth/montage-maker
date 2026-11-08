import assert from 'node:assert/strict'
import { test } from 'node:test'
import { linToDb, nextStripLevel, resetStripLevel, sanitizeTrackMeters, SILENT_LEVEL } from '../src/shared/trackMeters'

test('sanitizeTrackMeters drops malformed entries and bounds numbers', () => {
  assert.deepEqual(sanitizeTrackMeters(undefined), [])
  assert.deepEqual(sanitizeTrackMeters('x'), [])
  const out = sanitizeTrackMeters([
    { id: 'a', peakL: 0.5, peakR: 2, rmsL: 0.1, rmsR: NaN },
    { id: '', peakL: 1 },
    { peakL: 1 },
    null,
    { id: 'b', peakL: -3, peakR: 1e9, rmsL: 'x', rmsR: 0 }
  ])
  assert.equal(out.length, 2)
  assert.deepEqual(out[0], { id: 'a', peakL: 0.5, peakR: 2, rmsL: 0.1, rmsR: 0 })
  assert.deepEqual(out[1], { id: 'b', peakL: 0, peakR: 1000, rmsL: 0, rmsR: 0 })
})

test('strip level: exact dB, peak hold, clip latch until reset', () => {
  assert.ok(Math.abs(linToDb(0.5) - -6.0206) < 1e-3)
  assert.equal(linToDb(0), -Infinity)
  let s = nextStripLevel(SILENT_LEVEL, { id: 'a', peakL: 0.5, peakR: 0.25, rmsL: 0.2, rmsR: 0.1 }, 1000)
  assert.ok(Math.abs(s.peakDbL - -6.0206) < 1e-3 && Math.abs(s.peakDbR - -12.0412) < 1e-3)
  assert.ok(Math.abs(s.rmsDb - linToDb(0.2)) < 1e-9)
  assert.equal(s.clip, false)
  assert.ok(Math.abs(s.hold.db - -6.0206) < 1e-3)
  s = nextStripLevel(s, { id: 'a', peakL: 1.2, peakR: 0, rmsL: 0.5, rmsR: 0.5 }, 1100)
  assert.equal(s.clip, true)
  s = nextStripLevel(s, null, 1200) // the track went quiet: bars drop, the clip latch and the hold stay
  assert.equal(s.peakDbL, -Infinity)
  assert.equal(s.clip, true)
  assert.ok(s.hold.db > 1)
  s = resetStripLevel(s)
  assert.equal(s.clip, false)
  assert.equal(s.hold.db, -Infinity)
  s = nextStripLevel(s, { id: 'a', peakL: 0.9999, peakR: 0, rmsL: 0, rmsR: 0 }, 1300)
  assert.equal(s.clip, false, 'just below full scale is not a clip')
})

test('clip count counts edges, max-peak holds without decay, and a click resets both', () => {
  let s = nextStripLevel(SILENT_LEVEL, { id: 'a', peakL: 1.1, peakR: 0, rmsL: 0.5, rmsR: 0.5 }, 0)
  assert.equal(s.clips, 1)
  s = nextStripLevel(s, { id: 'a', peakL: 1.3, peakR: 0, rmsL: 0.5, rmsR: 0.5 }, 100)
  assert.equal(s.clips, 1, 'a clip that continues across reports is still one event')
  s = nextStripLevel(s, { id: 'a', peakL: 0.2, peakR: 0, rmsL: 0, rmsR: 0 }, 200)
  s = nextStripLevel(s, { id: 'a', peakL: 1, peakR: 0, rmsL: 0, rmsR: 0 }, 300)
  assert.equal(s.clips, 2, 'a new clip after a quiet report is a new event')
  s = nextStripLevel(s, null, 60000)
  assert.ok(Math.abs(s.maxDb - linToDb(1.3)) < 1e-9, 'max-peak does not decay with the hold')
  s = resetStripLevel(s)
  assert.equal(s.clips, 0)
  assert.equal(s.maxDb, -Infinity)
})
