import { test } from 'node:test'
import assert from 'node:assert/strict'
import { closeDue, normalizePasswordAfter, passwordDue, passwordProblem, pinProblem, retryDelayMs } from '../src/shared/securityPolicy'
import { addPending, cleanEntry, merge, openLog, PENDING_MAX, prune, sealLog, type LogEntry } from '../src/main/securityLog'
import { setSealer } from '../src/main/platform'

test('PIN policy: 4-8 digits, no repeats, runs or common PINs', () => {
  for (const ok of ['482913', '7391', '58204716']) assert.equal(pinProblem(ok), null, ok)
  for (const bad of ['123', '123456789', '12a456', '1111', '123456', '654321', '7890', '0000', '000000', '121212', '']) assert.notEqual(pinProblem(bad), null, bad)
})

test('password policy: at least 8 characters, no trivial ones', () => {
  assert.equal(passwordProblem('correct horse'), null)
  assert.notEqual(passwordProblem('short'), null)
  assert.notEqual(passwordProblem('aaaaaaaa'), null)
  assert.notEqual(passwordProblem('Password1'), null)
  assert.equal(passwordProblem('abcd', 4), null)
})

test('password-after rule', () => {
  const t = 1_000_000_000_000
  assert.equal(passwordDue(8, t - 3_600_000, t), false)
  assert.equal(passwordDue(8, t - 8 * 3_600_000, t), true)
  assert.equal(passwordDue('always', t, t), true)
  assert.equal(passwordDue('never', null, t), false)
  assert.equal(passwordDue(8, null, t), true)
  assert.equal(passwordDue(8, t + 1000, t), true)
  assert.equal(normalizePasswordAfter('x'), 8)
  assert.equal(normalizePasswordAfter(24), 24)
})

test('project close rule and retry delay', () => {
  const t = 1_000_000_000_000
  assert.equal(closeDue({ mode: 'never', minutes: 5 }, null, t), false)
  assert.equal(closeDue({ mode: 'lock', minutes: 5 }, t, t), true)
  assert.equal(closeDue({ mode: 'after', minutes: 5 }, t - 4 * 60_000, t), false)
  assert.equal(closeDue({ mode: 'after', minutes: 5 }, t - 6 * 60_000, t), true)
  assert.equal(closeDue({ mode: 'after', minutes: 5 }, null, t), true)
  assert.equal(retryDelayMs(4, 5), 0)
  assert.equal(retryDelayMs(5, 5), 30_000)
  assert.equal(retryDelayMs(6, 5), 60_000)
  assert.equal(retryDelayMs(500, 5), 24 * 3_600_000)
})

test('log entries only keep vocabulary; pending list folds floods and never evicts decoy or disable events', () => {
  assert.equal(cleanEntry({ t: 1, kind: 'bogus' as never }), null)
  assert.deepEqual(cleanEntry({ t: 1, kind: 'unlock', method: 'pin', detail: 'C:\\secret\\file.mp4' }), { t: 1, kind: 'unlock', method: 'pin' })
  let list: LogEntry[] = [{ t: 1, kind: 'decoy-used' }]
  for (let i = 0; i < 1000; i++) list = addPending(list, { t: 10 + i, kind: 'unlock-failed', method: 'pin' })
  assert.ok(list.some((e) => e.kind === 'decoy-used'))
  assert.equal(list.reduce((n, e) => n + (e.kind === 'unlock-failed' ? e.n ?? 1 : 0), 0), 1000)
  list = []
  for (let i = 0; i < PENDING_MAX + 50; i++) list = addPending(list, { t: i, kind: i % 2 ? 'lock' : 'unlock', method: 'pin' })
  assert.ok(list.length <= PENDING_MAX + 1)
  const pins = addPending([{ t: 5, kind: 'pin-disabled' }], { t: 6, kind: 'lock' })
  assert.equal(pins[0]!.kind, 'pin-disabled')
})

test('log keeps 90 days and 1000 entries, merges idempotently and seals under the key', () => {
  const now = 200 * 86_400_000
  assert.equal(prune([{ t: 1, kind: 'lock' }, { t: now - 1000, kind: 'lock' }], now).length, 1)
  const big = Array.from({ length: 1200 }, (_, i) => ({ t: now - 1200 + i, kind: 'lock' as const }))
  assert.equal(prune(big, now).length, 1000)
  const a: LogEntry[] = [{ t: now - 5, kind: 'unlock', method: 'pin' }]
  const p: LogEntry[] = [{ t: now - 9, kind: 'unlock-failed', method: 'pin' }, a[0]!]
  const m = merge(a, p, now)
  assert.equal(m.length, 2)
  assert.deepEqual(merge(m, p, now), m)
  setSealer(null)
  const key = Buffer.alloc(32, 9)
  const sealed = sealLog(key, m)
  assert.deepEqual(openLog(key, sealed), m)
  assert.equal(openLog(Buffer.alloc(32, 8), sealed), null)
  sealed[40] = sealed[40]! ^ 1
  assert.equal(openLog(key, sealed), null)
})
