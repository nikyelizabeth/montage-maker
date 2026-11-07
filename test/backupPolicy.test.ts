import test from 'node:test'
import assert from 'node:assert/strict'
import { backupPolicyFor, planBackupRetention, type BackupEntry } from '../src/shared/backupPolicy'

test('backupPolicyFor clamps the keep setting to 1-50, default 10', () => {
  assert.equal(backupPolicyFor(undefined).keepLast, 10)
  assert.equal(backupPolicyFor('x').keepLast, 10)
  assert.equal(backupPolicyFor(0).keepLast, 1)
  assert.equal(backupPolicyFor(500).keepLast, 50)
  assert.equal(backupPolicyFor(7.9).keepLast, 7)
})

const H = 3_600_000
const NOW = new Date(2026, 10, 6, 12, 0, 0).getTime()
const mk = (hoursAgo: number, bytes = 10): BackupEntry => ({ name: `b${hoursAgo}`, time: NOW - hoursAgo * H, bytes })
const policy = { keepLast: 3, dailyDays: 7, maxBytes: 1000 }

test('keeps newest N and removes older same-day extras', () => {
  const e = [mk(1), mk(2), mk(3), mk(4), mk(5)]
  const r = planBackupRetention(e, NOW, policy)
  assert.deepEqual(r.keep.map((x) => x.name), ['b1', 'b2', 'b3'])
  assert.deepEqual(r.remove.map((x) => x.name).sort(), ['b4', 'b5'])
})

test('keeps the newest backup of each of the last 7 days, drops older days', () => {
  const e = [mk(1), mk(2), mk(3), mk(4), mk(30), mk(31), mk(24 * 3 + 1), mk(24 * 10)]
  const r = planBackupRetention(e, NOW, policy)
  const names = r.keep.map((x) => x.name)
  assert.ok(names.includes('b30'), 'yesterday kept')
  assert.ok(!names.includes('b31'), 'second backup of yesterday dropped')
  assert.ok(names.includes('b73'), 'day 3 kept')
  assert.ok(!names.includes('b240'), 'older than 7 days dropped')
})

test('size cap drops oldest but never the newest', () => {
  const e = [mk(1, 600), mk(2, 600), mk(3, 600)]
  const r = planBackupRetention(e, NOW, { ...policy, maxBytes: 1000 })
  assert.deepEqual(r.keep.map((x) => x.name), ['b1'])
  const huge = planBackupRetention([mk(1, 5000)], NOW, policy)
  assert.deepEqual(huge.keep.map((x) => x.name), ['b1'])
})

test('empty input and keepLast below 1 are safe', () => {
  assert.deepEqual(planBackupRetention([], NOW, policy), { keep: [], remove: [] })
  assert.equal(planBackupRetention([mk(1), mk(2)], NOW, { ...policy, keepLast: 0, dailyDays: 0 }).keep.length, 1)
})
