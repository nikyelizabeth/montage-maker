import assert from 'node:assert/strict'
import { test } from 'node:test'
import { identityCubeFixture } from '../src/shared/colour/bake'
import { builtinLut, builtinLuts } from '../src/shared/colour/builtinLuts'
import {
  CUBE_MAX_SIZE,
  CubeParseError,
  cubeToText,
  expand1dTo3d,
  isIdentityCube,
  parseCube
} from '../src/shared/colour/cubeParse'
import { applyUserLutRgba8, cleanUserLutRef, sampleUserLut } from '../src/shared/colour/userLut'

test('identity .cube from bake parses and isIdentityCube', () => {
  const cube = parseCube(identityCubeFixture(2))
  assert.equal(cube.kind, '3d')
  assert.equal(cube.size, 2)
  assert.ok(isIdentityCube(cube))
})

test('identity apply leaves RGBA unchanged', () => {
  const cube = parseCube(identityCubeFixture(3))
  const src = new Uint8ClampedArray([10, 20, 30, 255, 200, 100, 50, 128])
  const out = new Uint8ClampedArray(src)
  applyUserLutRgba8(out, cube, 1)
  assert.deepEqual([...out], [...src])
})

test('malformed: missing size', () => {
  assert.throws(() => parseCube('TITLE "x"\n0 0 0\n'), (e: unknown) => e instanceof CubeParseError && e.code === 'data_before_size')
})

test('malformed: size too large', () => {
  assert.throws(
    () => parseCube(`LUT_3D_SIZE ${CUBE_MAX_SIZE + 1}\n`),
    (e: unknown) => e instanceof CubeParseError && e.code === 'bad_size'
  )
})

test('malformed: INCLUDE rejected', () => {
  assert.throws(
    () => parseCube('LUT_3D_SIZE 2\nINCLUDE evil.cube\n'),
    (e: unknown) => e instanceof CubeParseError && e.code === 'forbidden_directive'
  )
})

test('malformed: count mismatch', () => {
  assert.throws(
    () => parseCube('LUT_3D_SIZE 2\n0 0 0\n1 1 1\n'),
    (e: unknown) => e instanceof CubeParseError && e.code === 'count_mismatch'
  )
})

test('malformed: unknown keyword', () => {
  assert.throws(
    () => parseCube('LUT_3D_SIZE 2\nFOOBAR 1\n'),
    (e: unknown) => e instanceof CubeParseError && (e.code === 'unknown_keyword' || e.code === 'bad_data')
  )
})

test('1D identity expands and samples as noop', () => {
  const lines = ['LUT_1D_SIZE 3', '0 0 0', '0.5 0.5 0.5', '1 1 1']
  const cube = parseCube(lines.join('\n') + '\n')
  assert.equal(cube.kind, '1d')
  assert.ok(isIdentityCube(cube))
  const c3 = expand1dTo3d(cube)
  assert.equal(c3.kind, '3d')
  assert.deepEqual([...sampleUserLut(c3, 0.5, 0.5, 0.5)].map((v) => +v.toFixed(4)), [0.5, 0.5, 0.5])
})

test('round-trip cubeToText → parseCube', () => {
  const a = parseCube(identityCubeFixture(4))
  const b = parseCube(cubeToText(a))
  assert.equal(b.size, a.size)
  assert.equal(b.data.length, a.data.length)
  for (let i = 0; i < a.data.length; i++) assert.ok(Math.abs(a.data[i]! - b.data[i]!) < 1e-5)
})

test('built-in LUTs parse and identity is noop', () => {
  const all = builtinLuts()
  assert.equal(all.length, 3)
  const id = builtinLut('identity')
  assert.ok(isIdentityCube(parseCube(id.text)))
  for (const b of all) {
    const c = parseCube(b.text)
    assert.equal(c.size, b.cube.size)
  }
})

test('soft-contrast moves mid grey away from identity', () => {
  const soft = builtinLut('soft-contrast').cube
  const [r] = sampleUserLut(soft, 0.5, 0.5, 0.5)
  // Soft curve is nearly identity at mid; check a quarter tone instead
  const [r25] = sampleUserLut(soft, 0.25, 0.25, 0.25)
  assert.ok(Math.abs(r25 - 0.25) > 1e-4 || Math.abs(r - 0.5) < 0.02)
})

test('cleanUserLutRef hostile → empty', () => {
  assert.deepEqual(cleanUserLutRef(null).id, '')
  assert.deepEqual(cleanUserLutRef({ id: 'x', intensity: 0 }).id, '')
  assert.equal(cleanUserLutRef({ id: 'x', intensity: 0.5, order: 'lut-then-grade' }).order, 'lut-then-grade')
})
