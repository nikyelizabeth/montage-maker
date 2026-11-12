// Failed-unlock notice copy (UX-shuffled-pinpad-and-failed-unlock-alert). Vault alert/decoy coverage stays in securityVault.test.ts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatFailedUnlockAlert } from '../src/renderer/src/components/LockScreen'

test('formatFailedUnlockAlert: count and local time; never guesses or secret material', () => {
  const at = Date.parse('2026-11-11T12:34:00Z')
  const text = formatFailedUnlockAlert({ count: 3, lastAt: at })
  assert.match(text, /^3 failed unlock attempts while you were away — last at /)
  assert.doesNotMatch(text, /guess|entered|typed/i)
  assert.doesNotMatch(text, /\bPIN\b|\bpassword\b/i)
  const one = formatFailedUnlockAlert({ count: 1, lastAt: at })
  assert.match(one, /^1 failed unlock attempt while you were away — last at /)
})
