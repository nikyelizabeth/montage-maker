import assert from 'node:assert/strict'
import { test } from 'node:test'
import { identityCubeFixture } from '../src/shared/colour/bake'
import { builtinLut } from '../src/shared/colour/builtinLuts'
import { setClipUserLut, userLutOf, userLutKeyPart } from '../src/shared/colour/clipUserLut'
import { parseCube } from '../src/shared/colour/cubeParse'
import { applyUserLutRgba8, cleanUserLutRef } from '../src/shared/colour/userLut'
import { ffUserLut } from '../src/shared/montage/filters'

test('ffUserLut empty without path; tetrahedral with path', () => {
  assert.equal(ffUserLut(''), '')
  const s = ffUserLut('C:\\tmp\\u.cube')
  assert.match(s, /^,lut3d=file=/)
  assert.match(s, /interp=tetrahedral/)
  assert.match(s, /u\.cube/)
})

test('soft-contrast LUT changes pixels; identity does not', () => {
  const id = parseCube(identityCubeFixture(3))
  const soft = builtinLut('soft-contrast').cube
  const src = new Uint8ClampedArray([64, 64, 64, 255])
  const a = new Uint8ClampedArray(src)
  const b = new Uint8ClampedArray(src)
  applyUserLutRgba8(a, id, 1)
  applyUserLutRgba8(b, soft, 1)
  assert.deepEqual([...a], [...src])
  assert.ok(b[0] !== src[0] || b[1] !== src[1] || b[2] !== src[2])
})

test('clip userLut save/clear + cache key', () => {
  const c: { userLut?: ReturnType<typeof cleanUserLutRef> } = {}
  setClipUserLut(c, { id: 'builtin:identity', intensity: 0.5, order: 'lut-then-grade' })
  assert.equal(userLutOf(c).id, 'builtin:identity')
  assert.match(userLutKeyPart(c.userLut), /^ul1:builtin:identity/)
  setClipUserLut(c, null)
  assert.equal(userLutOf(c).id, '')
  assert.equal(userLutKeyPart(c.userLut), '')
})
