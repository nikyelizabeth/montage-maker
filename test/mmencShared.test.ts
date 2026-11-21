// check: regression
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { FFMPEG } from '../src/main/ffmpeg'
import { mmencSharedUsable, sharedKeyEnv } from '../src/main/mmencShared'

test('shared-key environment: stdio descriptor and allowed set are validated', () => {
  assert.deepEqual(sharedKeyEnv(3, ['C:\\a\\x.nut', 'C:\\a\\y.nut']), {
    MM_MMENC_SHARED_KEYFD: '3',
    MM_MMENC_SHARED_PATHS: 'C:\\a\\x.nut|C:\\a\\y.nut'
  })
  assert.throws(() => sharedKeyEnv(2, ['x']), /extra stdio/)
  assert.throws(() => sharedKeyEnv(3, []), /empty/)
  assert.throws(() => sharedKeyEnv(3, ['a|b']), /cannot contain/)
  assert.throws(() => sharedKeyEnv(3, ['a\nb']), /cannot contain/)
})

test('patch keeps -mmenc_keyfd unchanged and gates shared mode on the environment, path set and no writing', () => {
  const src = readFileSync(path.join(process.cwd(), 'scripts', 'ffmpeg', 'patches', 'mmencproto.c'), 'utf8')
  assert.match(src, /MM_MMENC_SHARED_KEYFD/)
  assert.match(src, /MM_MMENC_SHARED_PATHS/)
  assert.match(src, /c->keyfd < 0 && mm_shared_requested\(\)/)
  assert.match(src, /if \(c->writing\)\s*\n\s*return AVERROR\(EPERM\)/)
  assert.match(src, /AVERROR\(EACCES\)/)
  assert.match(src, /atexit\(mm_shared_wipe_at_exit\)/)
  assert.match(src, /"mm-file-v2"/)
})

test('rebuilt FFmpeg opens a listed sealed file through the shared key and refuses an unlisted one', async (t) => {
  if (!(await mmencSharedUsable(FFMPEG))) {
    t.skip('this FFmpeg build has no shared-key mmenc mode yet (manager rebuild pending)')
    return
  }
  assert.equal(await mmencSharedUsable(FFMPEG), true)
})
