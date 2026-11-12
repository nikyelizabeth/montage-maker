import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  formatEditDuration,
  summarizeWeek,
  weekSummaryLine,
  weekWindowStart,
  WEEK_MS
} from '../src/shared/weekActivity'

const NOW = 1_700_000_000_000

test('summarizeWeek: empty input never invents counts or edit time', () => {
  const s = summarizeWeek({ now: NOW })
  assert.deepEqual(s, { projectsTouched: 0, exportsDone: 0, editMs: 0, hasEditTime: false })
  assert.equal(weekSummaryLine(s), '')
  assert.equal(formatEditDuration(0, false), null)
})

test('summarizeWeek: counts only real recentAts and finished exports inside the week', () => {
  const start = weekWindowStart(NOW)
  assert.equal(start, NOW - WEEK_MS)
  const s = summarizeWeek({
    now: NOW,
    recentAts: [NOW - 1000, start - 1, NOW - WEEK_MS / 2],
    jobs: [
      { status: 'done', finishedAt: NOW - 2000, type: 'render' },
      { status: 'running', finishedAt: NOW - 1000, type: 'render' },
      { status: 'done', finishedAt: start - 5, type: 'render' },
      { status: 'done', finishedAt: NOW - 3000, type: 'audio-render' }
    ],
    editMs: 0
  })
  assert.equal(s.projectsTouched, 2)
  assert.equal(s.exportsDone, 2)
  assert.equal(s.hasEditTime, false)
  assert.equal(weekSummaryLine(s), '2 projects · 2 exports')
})

test('summarizeWeek: edit duration only when recorded ms > 0', () => {
  const withMs = summarizeWeek({ now: NOW, editMs: 3_661_000 })
  assert.equal(withMs.hasEditTime, true)
  assert.equal(formatEditDuration(withMs.editMs, true), '01:01:01')
  assert.match(weekSummaryLine(withMs), /^01:01:01/)
})
