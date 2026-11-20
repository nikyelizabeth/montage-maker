import assert from 'node:assert/strict'
import { test } from 'node:test'
import { builtinLut } from '../src/shared/colour/builtinLuts'
import {
  DEFAULT_EXPORT_LUT_SIZE,
  EXPORT_LUT_SIZES,
  clampExportLutSize,
  exportGradeAsCube,
  identityExportCube
} from '../src/shared/colour/cubeExport'
import { isIdentityCube, parseCube } from '../src/shared/colour/cubeParse'
import { cleanGradeSpec, identityGrade } from '../src/shared/colour/gradeSpec'
import { sampleUserLut } from '../src/shared/colour/userLut'

test('clampExportLutSize snaps to 17/33/65', () => {
  assert.equal(clampExportLutSize(17), 17)
  assert.equal(clampExportLutSize(33), 33)
  assert.equal(clampExportLutSize(65), 65)
  assert.equal(clampExportLutSize(undefined), DEFAULT_EXPORT_LUT_SIZE)
  assert.equal(clampExportLutSize(20), 17)
  assert.equal(clampExportLutSize(40), 33)
  assert.equal(clampExportLutSize(60), 65)
  assert.deepEqual([...EXPORT_LUT_SIZES], [17, 33, 65])
})

test('identity export cube parses and isIdentityCube for each size', () => {
  for (const size of EXPORT_LUT_SIZES) {
    const text = identityExportCube(size)
    const cube = parseCube(text)
    assert.equal(cube.kind, '3d')
    assert.equal(cube.size, size)
    assert.ok(isIdentityCube(cube), `size ${size} should be identity`)
    assert.match(text, /# COLOUR_SPACE display-srgb/)
    assert.match(text, /# PRIMARIES rec709/)
    assert.match(text, /# TRANSFER sdr/)
    assert.match(text, /# COMPOSITION colour-grade only/)
    assert.match(text, /DOMAIN_MIN 0 0 0/)
    assert.match(text, /DOMAIN_MAX 1 1 1/)
    assert.match(text, /Not a J2K/)
  }
})

test('non-identity grade changes lattice; metadata still present', () => {
  const grade = cleanGradeSpec({ adjustments: { exposure: 1, saturation: 0.4 } })
  const text = exportGradeAsCube(grade, { size: 17, title: 'Warm lift' })
  assert.match(text, /TITLE "Warm lift"/)
  assert.match(text, /# GRADE adjusted/)
  const cube = parseCube(text)
  assert.equal(cube.size, 17)
  assert.equal(isIdentityCube(cube), false)
  // Mid grey should lift with +1 stop exposure
  const mid = sampleUserLut(cube, 0.5, 0.5, 0.5)
  assert.ok(mid[0]! > 0.5 && mid[1]! > 0.5 && mid[2]! > 0.5)
})

test('optional user LUT is baked; order grade-then-lut vs lut-then-grade differ', () => {
  const grade = cleanGradeSpec({ adjustments: { temperature: 0.5 } })
  const soft = builtinLut('soft-contrast').cube
  const a = parseCube(exportGradeAsCube(grade, { size: 17, userLut: soft, userLutIntensity: 1, order: 'grade-then-lut' }))
  const b = parseCube(exportGradeAsCube(grade, { size: 17, userLut: soft, userLutIntensity: 1, order: 'lut-then-grade' }))
  assert.match(exportGradeAsCube(grade, { size: 17, userLut: soft, order: 'grade-then-lut' }), /colour-grade then user-lut/)
  assert.match(exportGradeAsCube(grade, { size: 17, userLut: soft, order: 'lut-then-grade' }), /user-lut then colour-grade/)
  const pa = sampleUserLut(a, 0.3, 0.4, 0.5)
  const pb = sampleUserLut(b, 0.3, 0.4, 0.5)
  const same = Math.abs(pa[0]! - pb[0]!) < 1e-6 && Math.abs(pa[1]! - pb[1]!) < 1e-6 && Math.abs(pa[2]! - pb[2]!) < 1e-6
  assert.equal(same, false, 'order should change the baked lattice')
})

test('zero intensity user LUT omitted from composition tag', () => {
  const soft = builtinLut('soft-contrast').cube
  const text = exportGradeAsCube(identityGrade(), { size: 17, userLut: soft, userLutIntensity: 0 })
  assert.match(text, /colour-grade only/)
  assert.ok(isIdentityCube(parseCube(text)))
})
