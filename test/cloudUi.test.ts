import test from 'node:test'
import assert from 'node:assert/strict'
import { NEUTRAL_CLOUD_STATUS, type CloudStatus } from '../src/shared/assistant/cloud'
import { canAskOnline, cloudErrorText, cloudOfflineReason, cloudTooLarge, defaultCloudForm, showCloudSettings, validateCloudForm } from '../src/shared/assistant/cloudUi'

const st = (o: Partial<CloudStatus>): CloudStatus => ({ available: true, enabled: true, hasKey: true, config: null, ...o })

test('Ask online needs available + enabled + key', () => {
  assert.equal(canAskOnline(st({})), true)
  assert.equal(canAskOnline(st({ enabled: false })), false)
  assert.equal(canAskOnline(st({ hasKey: false })), false)
  assert.equal(canAskOnline(NEUTRAL_CLOUD_STATUS), false)
  assert.equal(canAskOnline(null), false)
})

test('settings section is hidden when cloud is not available (guest, decoy, locked)', () => {
  assert.equal(showCloudSettings(NEUTRAL_CLOUD_STATUS), false)
  assert.equal(showCloudSettings(null), false)
  assert.equal(showCloudSettings(st({ enabled: false, hasKey: false })), true)
  assert.equal(cloudOfflineReason(st({ hasKey: false })), 'Add a key first.')
  assert.equal(cloudOfflineReason(st({})), null)
})

test('error texts', () => {
  assert.match(cloudErrorText({ ok: false, code: 'nokey', message: 'x' }), /No key/)
  assert.equal(cloudErrorText({ ok: false, code: 'declined', message: 'Nothing was sent.' }), 'Nothing was sent.')
  assert.equal(cloudErrorText({ ok: false, code: 'server', message: 'The online assistant did not answer.' }), 'The online assistant did not answer.')
})

test('too large / empty questions are caught before the dialog', () => {
  assert.equal(cloudTooLarge('How long is scene 2?', 'scene 1\nscene 2'), null)
  assert.match(cloudTooLarge('', undefined) ?? '', /Type a question/)
  assert.match(cloudTooLarge('q'.repeat(1500), undefined) ?? '', /too large/i)
  assert.equal(cloudTooLarge('q', 'x'.repeat(100000)), null) // the digest is cut to a size that fits the dialog
})

test('form validation', () => {
  const f = { ...defaultCloudForm('anthropic'), model: 'claude-sonnet-5-5', key: 'sk-test-12345678' }
  const ok = validateCloudForm(f)
  assert.equal(ok.ok, true)
  assert.equal(validateCloudForm({ ...f, baseUrl: 'http://example.com' }).ok, false)
  assert.equal(validateCloudForm({ ...f, key: 'short' }).ok, false)
  assert.equal(validateCloudForm({ ...f, model: '' }).ok, false)
  assert.equal(validateCloudForm({ ...f, baseUrl: 'http://127.0.0.1:9/v1', provider: 'openai-compatible' }).ok, true)
})
