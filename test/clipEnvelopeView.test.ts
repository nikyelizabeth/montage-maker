import test from 'node:test'
import assert from 'node:assert/strict'
import { dbToY, yToDb, sampleToX, xToSample, pointToPixel, envelopeLine } from '../src/renderer/src/components/music/envelopeView'

test('db and y map both ways, clamped to the view', () => {
  assert.equal(dbToY(12, 100), 0)
  assert.equal(dbToY(-48, 100), 100)
  assert.equal(dbToY(-96, 100), 100)
  assert.equal(dbToY(30, 100), 0)
  assert.equal(yToDb(0, 100), 12)
  assert.equal(yToDb(100, 100), -48)
  assert.ok(Math.abs(yToDb(dbToY(0, 120), 120) - 0) < 1e-9)
})

test('sample and x map both ways', () => {
  assert.equal(sampleToX(500, 1000, 200), 100)
  assert.equal(xToSample(100, 1000, 200), 500)
  assert.equal(xToSample(-5, 1000, 200), 0)
  assert.equal(xToSample(999, 1000, 200), 1000)
})

test('point to pixel', () => {
  assert.deepEqual(pointToPixel({ at: 250, db: 12 }, 1000, { width: 400, height: 60 }), { x: 100, y: 0 })
})

test('line is sampled from the real rule and holds the ends', () => {
  const line = envelopeLine([{ at: 0, db: 0 }, { at: 1000, db: -48 }], 1000, { width: 11, height: 60 })
  assert.equal(line.length, 11)
  assert.equal(line[0].x, 0)
  assert.equal(line[10].x, 11)
  assert.ok(Math.abs(line[0].y - dbToY(0, 60)) < 1e-9)
  assert.ok(line[10].y > 55)
  // halfway in LINEAR gain is about -6 dB, not -24: the drawn curve follows the rule
  assert.ok(Math.abs(line[5].y - dbToY(20 * Math.log10(0.5 + 0.5 * Math.pow(10, -48 / 20) * (1 - 0)) , 60)) < 2)
  assert.deepEqual(envelopeLine([], 1000, { width: 10, height: 10 }), [])
})
