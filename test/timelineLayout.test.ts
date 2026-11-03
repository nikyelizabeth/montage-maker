import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DENSITY_LIMITS, panelSpace, rowHeight, stepRowHeight } from '../src/shared/timelineLayout'

test('rowHeight: few panels in a tall window use the density maximum', () => {
  assert.equal(rowHeight(1, 600, 'normal'), 24)
  assert.equal(rowHeight(3, 600, 'compact'), 16)
  assert.equal(rowHeight(3, 600, 'large'), 40)
})

test('rowHeight: rows share the space and never go below the minimum', () => {
  assert.equal(rowHeight(8, 160, 'normal'), 20)
  assert.equal(rowHeight(16, 400, 'normal'), 24)
  assert.equal(rowHeight(64, 600, 'normal'), 12)
  assert.equal(rowHeight(64, 600, 'compact'), 10)
  assert.equal(rowHeight(64, 600, 'large'), 18)
})

test('rowHeight: short window gives the readable minimum', () => {
  for (const d of ['compact', 'normal', 'large'] as const) {
    assert.equal(rowHeight(8, 40, d), DENSITY_LIMITS[d].min)
    assert.equal(rowHeight(8, 0, d), DENSITY_LIMITS[d].min)
  }
})

test('rowHeight: zero rows, bad numbers, unknown density', () => {
  assert.equal(rowHeight(0, 100, 'normal'), 24 > 100 ? 100 : 24)
  assert.equal(rowHeight(NaN, NaN, 'normal'), 12)
  assert.equal(rowHeight(4, -50, 'normal'), 12)
  assert.equal(rowHeight(4, 1000, 'bogus' as never), 24)
})

test('rowHeight is monotonic in space and in density', () => {
  for (const n of [1, 8, 16, 64]) {
    let prev = 0
    for (let h = 0; h <= 2000; h += 50) {
      const v = rowHeight(n, h, 'normal')
      assert.ok(v >= prev)
      prev = v
    }
    assert.ok(rowHeight(n, 800, 'compact') <= rowHeight(n, 800, 'normal'))
    assert.ok(rowHeight(n, 800, 'normal') <= rowHeight(n, 800, 'large'))
  }
})

test('stepRowHeight keeps the absolute bounds', () => {
  assert.equal(stepRowHeight(24, 0), 24)
  assert.equal(stepRowHeight(24, -20), 8)
  assert.equal(stepRowHeight(24, 20), 160)
  assert.equal(stepRowHeight(24, NaN), 24)
})

test('panelSpace is never negative', () => {
  assert.equal(panelSpace(500, 100, 60), 340)
  assert.equal(panelSpace(0, 100, 60), 0)
  assert.equal(panelSpace(NaN, 100, 60), 0)
})
