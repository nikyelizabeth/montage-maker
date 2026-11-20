import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  bakeGradeCube,
  bakeGradeLut,
  applyGradeRgba8,
  gradeCacheKey,
  identityCubeFixture,
  sampleLut3d
} from '../src/shared/colour/bake'
import { applyGradeRgb01 } from '../src/shared/colour/gradeMath'
import {
  applyGradeRgba8IdentityOnly,
  cleanGradeSpec,
  identityGrade,
  isIdentityGrade
} from '../src/shared/colour/gradeSpec'
import { gradeOf, hasGrade, setClipGrade } from '../src/shared/colour/clipGrade'
import { ffGrade } from '../src/shared/montage/filters'
import { gradeFromProjectFields, gradeSpecForSave } from '../src/shared/montage/gradeSerialize'

test('identity RGB apply is a noop', () => {
  const [r, g, b] = applyGradeRgb01(0.25, 0.5, 0.75, identityGrade().adjustments)
  assert.equal(r, 0.25)
  assert.equal(g, 0.5)
  assert.equal(b, 0.75)
})

test('identity LUT lattice ≈ identity (max abs err < 1e-6)', () => {
  const lut = bakeGradeLut(identityGrade(), 5)
  let max = 0
  const s = 5
  for (let bi = 0; bi < s; bi++) {
    for (let gi = 0; gi < s; gi++) {
      for (let ri = 0; ri < s; ri++) {
        const r = ri / (s - 1)
        const g = gi / (s - 1)
        const b = bi / (s - 1)
        const [ro, go, bo] = sampleLut3d(lut, s, r, g, b)
        max = Math.max(max, Math.abs(ro - r), Math.abs(go - g), Math.abs(bo - b))
      }
    }
  }
  assert.ok(max < 1e-6, `max err ${max}`)
})

test('identity cube fixture is a valid .cube and a noop sample', () => {
  const text = identityCubeFixture(2)
  assert.match(text, /LUT_3D_SIZE 2/)
  assert.match(text, /0\.000000 0\.000000 0\.000000/)
  assert.match(text, /1\.000000 1\.000000 1\.000000/)
  const lut = bakeGradeLut(identityGrade(), 2)
  assert.deepEqual([...sampleLut3d(lut, 2, 0, 0, 0)], [0, 0, 0])
  assert.deepEqual([...sampleLut3d(lut, 2, 1, 1, 1)], [1, 1, 1])
})

test('non-identity exposure brightens mid grey; RGBA8 path matches', () => {
  const grade = cleanGradeSpec({ adjustments: { exposure: 1 } })
  const [r] = applyGradeRgb01(0.25, 0.25, 0.25, grade.adjustments)
  assert.ok(r > 0.45 && r < 0.55, `got ${r}`)
  const buf = new Uint8ClampedArray([64, 64, 64, 255])
  applyGradeRgba8(buf, grade)
  assert.ok(buf[0]! > 100)
  assert.equal(buf[3], 255)
  const stub = new Uint8ClampedArray([64, 64, 64, 255])
  applyGradeRgba8IdentityOnly(stub, grade)
  assert.equal(stub[0], buf[0])
})

test('gradeCacheKey empty for identity; set for exposure', () => {
  assert.equal(gradeCacheKey(identityGrade()), '')
  assert.match(gradeCacheKey(cleanGradeSpec({ adjustments: { exposure: 0.5 } })), /^g1:/)
})

test('ffGrade empty for identity; lut3d for non-identity', () => {
  assert.equal(ffGrade(identityGrade(), 'C:/tmp/g.cube'), '')
  assert.equal(ffGrade(cleanGradeSpec({ adjustments: { saturation: 0.2 } }), ''), '')
  const s = ffGrade(cleanGradeSpec({ adjustments: { saturation: 0.2 } }), 'C:\\tmp\\g.cube')
  assert.match(s, /^,lut3d=file=/)
  assert.match(s, /g\.cube/)
})

test('clip grade helpers: old project fields stay identity; set/clear', () => {
  assert.ok(isIdentityGrade(gradeFromProjectFields({ version: 4 })))
  assert.ok(isIdentityGrade(gradeOf({})))
  assert.equal(hasGrade({}), false)
  const c: { grade?: ReturnType<typeof cleanGradeSpec> } = {}
  setClipGrade(c, cleanGradeSpec({ adjustments: { exposure: 0.5 } }))
  assert.ok(hasGrade(c))
  assert.ok(gradeSpecForSave(c.grade))
  setClipGrade(c, identityGrade())
  assert.equal(c.grade, undefined)
  assert.ok(!hasGrade(c))
})

test('bakeGradeCube contains size header and size^3 rows', () => {
  const size = 3
  const text = bakeGradeCube(cleanGradeSpec({ adjustments: { contrast: 0.2 } }), size)
  assert.match(text, new RegExp(`LUT_3D_SIZE ${size}`))
  const rows = text.trim().split('\n').filter((l) => /^\d/.test(l))
  assert.equal(rows.length, size * size * size)
})
