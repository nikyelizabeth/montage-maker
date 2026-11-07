import assert from 'node:assert/strict'
import test from 'node:test'
import { coverageSummary } from './coverage.mjs'

test('coverage percentages never erase a failing suite status', () => {
  const result = coverageSummary('# all files | 90.5 | 80 | 70 |', 1)
  assert.equal(result.measured, true)
  assert.equal(result.linePercent, 90.5)
  assert.equal(result.testsPassed, false)
  assert.equal(result.exitCode, 1)
})

test('missing coverage is explicit and preserves execution failure', () => {
  assert.deepEqual(coverageSummary('', 2), {
    measured: false, exitCode: 2, testsPassed: false,
    note: 'coverage summary not found in test output'
  })
  assert.equal(coverageSummary('# all files | 90 | 80 | 70 |', 0).testsPassed, true)
})
