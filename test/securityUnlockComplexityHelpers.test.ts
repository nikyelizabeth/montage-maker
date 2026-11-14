import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  isBackupUnlockMethod,
  lockedOutUnlockResult,
  normalizeUnlockText0,
  primaryDecoyAfterFailureKind,
  retryInSeconds
} from '../src/main/securityUnlockComplexityHelpers'

test('isBackupUnlockMethod is only master and recovery', () => {
  assert.equal(isBackupUnlockMethod('master'), true)
  assert.equal(isBackupUnlockMethod('recovery'), true)
  assert.equal(isBackupUnlockMethod('primary'), false)
  assert.equal(isBackupUnlockMethod('questions'), false)
})

test('normalizeUnlockText0 stringifies non-questions; questions join like normalizeAnswers', () => {
  assert.equal(normalizeUnlockText0('primary', '482913'), '482913')
  assert.equal(normalizeUnlockText0('master', ['x']), 'x')
  assert.equal(normalizeUnlockText0('questions', [' One ', 'Two']), 'one\u0000two')
  assert.equal(normalizeUnlockText0('questions', 'Alone'), 'alone')
})

test('retryInSeconds uses the captured t', () => {
  assert.equal(retryInSeconds(1_000_500, 1_000_000), 1)
  assert.equal(retryInSeconds(1_001_000, 1_000_000), 1)
  assert.equal(retryInSeconds(1_001_001, 1_000_000), 2)
})

test('lockedOutUnlockResult is the prior identical lockedOut shape', () => {
  assert.deepEqual(lockedOutUnlockResult(), { ok: false, lockedOut: true, attemptsLeft: 0 })
})

test('primaryDecoyAfterFailureKind: lockedOut, retryIn (incl 0), or error suppress decoy', () => {
  assert.equal(primaryDecoyAfterFailureKind({ ok: false, lockedOut: true, attemptsLeft: 0 }), 'failure')
  assert.equal(primaryDecoyAfterFailureKind({ ok: false, retryIn: 0 }), 'failure')
  assert.equal(primaryDecoyAfterFailureKind({ ok: false, retryIn: 12, attemptsLeft: 1 }), 'failure')
  assert.equal(primaryDecoyAfterFailureKind({ ok: false, error: 'Data erased.' }), 'failure')
  assert.equal(primaryDecoyAfterFailureKind({ ok: false, attemptsLeft: 3 }), 'decoy')
})
