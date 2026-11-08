import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
// @ts-expect-error plain .mjs helper
import { runHarness } from '../scripts/qa-ui/run.mjs'

const dir = mkdtempSync(path.join(tmpdir(), 'qa-ui-timeout-'))

test('a stalled harness is killed at the limit and reported as timed out', async () => {
  const stall = path.join(dir, 'stall.mjs')
  writeFileSync(stall, 'setInterval(() => {}, 1000)')
  const r = await runHarness([stall], { timeoutMs: 1500, heartbeatMs: 400, shotsDir: dir })
  assert.equal(r.timedOut, true)
  assert.notEqual(r.status, 0)
})

test('a harness that finishes returns its exit code without timing out', async () => {
  const ok = path.join(dir, 'ok.mjs')
  writeFileSync(ok, 'process.exit(0)')
  const r = await runHarness([ok], { timeoutMs: 20000, shotsDir: dir })
  assert.equal(r.timedOut, false)
  assert.equal(r.status, 0)
})
