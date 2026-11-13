import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diskEncryptionStatus, parseProtectionStatus } from '../src/main/diskEncryptionStatus'

test('protection status text maps to encrypted / not-encrypted / unknown', () => {
  assert.equal(parseProtectionStatus('1\r\n'), 'encrypted')
  assert.equal(parseProtectionStatus('0'), 'not-encrypted')
  assert.equal(parseProtectionStatus('2'), 'unknown')
  assert.equal(parseProtectionStatus(''), 'unknown')
})

test('a failing query (no admin, no WMI) and other platforms report unknown, never throw', async () => {
  assert.equal((await diskEncryptionStatus('win32', async () => { throw new Error('Access denied') })).state, 'unknown')
  assert.equal((await diskEncryptionStatus('linux', async () => '1')).state, 'unknown')
  assert.equal((await diskEncryptionStatus('win32', async () => '1')).state, 'encrypted')
})
