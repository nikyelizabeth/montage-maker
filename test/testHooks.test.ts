import test from 'node:test'
import assert from 'node:assert/strict'
import { testCrashTarget, testHooksOn, testNoAudioService, testOpenPath, testPickMedia } from '../src/shared/testHooks'

test('the Import files answer is honoured only by an unpackaged hooks build, and only for photo/GIF/video paths', () => {
  const env = { MM_TEST_HOOKS: '1', MONTAGE_USER_DATA: 'x', MM_TEST_PICK_MEDIA: 'C:\\a\\one.mp4|C:\\a\\notes.txt|C:\\a\\two.PNG' }
  assert.deepEqual(testPickMedia(env, false), ['C:\\a\\one.mp4', 'C:\\a\\two.PNG'])
  assert.equal(testPickMedia(env, true), null)
  assert.equal(testPickMedia({ ...env, MM_TEST_HOOKS: '0' }, false), null)
  assert.equal(testPickMedia({ MM_TEST_HOOKS: '1', MONTAGE_USER_DATA: 'x' }, false), null)
})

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

test('MM_TEST_NO_AUDIO_SERVICE is honoured only by an unpackaged hooks build', () => {
  const on = { MM_TEST_HOOKS: '1', MONTAGE_USER_DATA: 'x', MM_TEST_NO_AUDIO_SERVICE: '1' }
  assert.equal(testNoAudioService(on, false), true)
  assert.equal(testNoAudioService(on, true), false)
  assert.equal(testNoAudioService({ MM_TEST_NO_AUDIO_SERVICE: '1' }, false), false)
  assert.equal(testNoAudioService({ MM_TEST_HOOKS: '1', MONTAGE_USER_DATA: 'x' }, false), false)
})
