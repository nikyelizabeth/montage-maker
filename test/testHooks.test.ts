import test from 'node:test'
import assert from 'node:assert/strict'
import { testHooksOn } from '../src/shared/testHooks'

test('test hooks need an unpackaged app, MM_TEST_HOOKS=1 and an isolated data folder', () => {
  assert.equal(testHooksOn({ MM_TEST_HOOKS: '1', MONTAGE_USER_DATA: 'C:\\tmp\\x' }, false), true)
  assert.equal(testHooksOn({ MM_TEST_HOOKS: '1' }, false), false)
  assert.equal(testHooksOn({ MONTAGE_USER_DATA: 'C:\\tmp\\x' }, false), false)
  assert.equal(testHooksOn({ MM_TEST_HOOKS: '0', MONTAGE_USER_DATA: 'C:\\tmp\\x' }, false), false)
})

test('a packaged build ignores the test hooks whatever the environment says', () => {
  assert.equal(testHooksOn({ MM_TEST_HOOKS: '1', MONTAGE_USER_DATA: 'C:\\tmp\\x' }, true), false)
})
