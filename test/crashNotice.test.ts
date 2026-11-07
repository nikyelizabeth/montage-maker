import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beginRun, endRunCleanly } from '../src/main/crashNotice'

test('first run and clean exits report no crash', () => {
  const d = mkdtempSync(join(tmpdir(), 'mm-cn-'))
  try {
    assert.equal(beginRun(d).previousCrashAt, null)
    endRunCleanly(d)
    assert.equal(beginRun(d).previousCrashAt, null)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('a run that never exited cleanly is reported once at the next start', () => {
  const d = mkdtempSync(join(tmpdir(), 'mm-cn-'))
  try {
    beginRun(d, new Date('2026-11-06T10:00:00Z'))
    assert.equal(beginRun(d).previousCrashAt, '2026-11-06T10:00:00.000Z')
    endRunCleanly(d)
    assert.equal(beginRun(d).previousCrashAt, null)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('marker holds only a flag and a time', () => {
  const d = mkdtempSync(join(tmpdir(), 'mm-cn-'))
  try {
    beginRun(d)
    assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(d, 'logs', 'run-state.json'), 'utf8'))).sort(), ['running', 'startedAt'])
  } finally { rmSync(d, { recursive: true, force: true }) }
})
