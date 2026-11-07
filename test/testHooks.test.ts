import test from 'node:test'
import assert from 'node:assert/strict'
import { testCrashTarget, testHooksOn, testOpenPath } from '../src/shared/testHooks'

test('test hooks need an unpackaged app, MM_TEST_HOOKS=1 and an isolated data folder', () => {
  assert.equal(testHooksOn({ MM_TEST_HOOKS: '1', MONTAGE_USER_DATA: 'C:\\tmp\\x' }, false), true)
  assert.equal(testHooksOn({ MM_TEST_HOOKS: '1' }, false), false)
  assert.equal(testHooksOn({ MONTAGE_USER_DATA: 'C:\\tmp\\x' }, false), false)
  assert.equal(testHooksOn({ MM_TEST_HOOKS: '0', MONTAGE_USER_DATA: 'C:\\tmp\\x' }, false), false)
})

test('a packaged build ignores the test hooks whatever the environment says', () => {
  assert.equal(testHooksOn({ MM_TEST_HOOKS: '1', MONTAGE_USER_DATA: 'C:\\tmp\\x' }, true), false)
})

test('forced crash is honoured only by an unpackaged hooks build and only for main or renderer', () => {
  const env = { MM_TEST_HOOKS: '1', MONTAGE_USER_DATA: 'C:\\tmp\\x', MM_TEST_CRASH: 'renderer' }
  assert.equal(testCrashTarget(env, false), 'renderer')
  assert.equal(testCrashTarget({ ...env, MM_TEST_CRASH: 'main' }, false), 'main')
  assert.equal(testCrashTarget(env, true), null)
  assert.equal(testCrashTarget({ ...env, MM_TEST_HOOKS: undefined }, false), null)
  assert.equal(testCrashTarget({ ...env, MM_TEST_CRASH: 'gpu' }, false), null)
})

test('the Open dialog answer is honoured only by an unpackaged hooks build, and only for a project file', () => {
  const env = { MM_TEST_HOOKS: '1', MONTAGE_USER_DATA: 'C:\\tmp\\x', MM_TEST_OPEN_PATH: 'C:\\tmp\\a.montage.json' }
  assert.equal(testOpenPath(env, false), 'C:\\tmp\\a.montage.json')
  assert.equal(testOpenPath(env, true), null)
  assert.equal(testOpenPath({ ...env, MM_TEST_HOOKS: undefined }, false), null)
  assert.equal(testOpenPath({ ...env, MM_TEST_OPEN_PATH: 'C:\\Windows\\system32\\evil.exe' }, false), null)
  assert.equal(testOpenPath({ ...env, MM_TEST_OPEN_PATH: undefined }, false), null)
})
