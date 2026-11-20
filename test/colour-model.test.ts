import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  GRADE_SPEC_VERSION,
  GRADE_WORKING_SPACE_1_6_19,
  applyGradeRgba8IdentityOnly,
  cleanGradeSpec,
  identityGrade,
  isIdentityGrade
} from '../src/shared/colour/gradeSpec'
import {
  defaultStageColour,
  hdrPreviewAllowed,
  readStageColour,
  sdrDisplayStageColour
} from '../src/shared/colour/stageColour'
import { GRADE_SPEC_VERSION as fromColor } from '../src/shared/color'
import {
  gradeFromProjectFields,
  gradeSpecForSave,
  parseGradeSpec
} from '../src/shared/montage/gradeSerialize'
import { GRADE_OPERATIONS, OPERATIONS, gradeOpColourSpace, gradeOperation, operation } from '../src/shared/vor/registry'

test('GRADE_SPEC_VERSION is re-exported from color.ts without changing HDR types', () => {
  assert.equal(fromColor, GRADE_SPEC_VERSION)
  assert.equal(GRADE_SPEC_VERSION, 1)
})

test('identity grade is all zeros in display-srgb', () => {
  const g = identityGrade()
  assert.equal(g.version, 1)
  assert.equal(g.workingSpace, GRADE_WORKING_SPACE_1_6_19)
  assert.equal(g.workingSpace, 'display-srgb')
  assert.ok(isIdentityGrade(g))
  assert.equal(g.adjustments.exposure, 0)
  assert.equal(g.adjustments.vibrance, 0)
})

test('cleanGradeSpec: missing/null/garbage → identity (old projects unchanged)', () => {
  assert.ok(isIdentityGrade(cleanGradeSpec(undefined)))
  assert.ok(isIdentityGrade(cleanGradeSpec(null)))
  assert.ok(isIdentityGrade(cleanGradeSpec('nope')))
  assert.ok(isIdentityGrade(cleanGradeSpec(42)))
  assert.ok(isIdentityGrade(cleanGradeSpec({})))
})

test('cleanGradeSpec clamps known fields and ignores unknown keys', () => {
  const g = cleanGradeSpec({
    version: 1,
    workingSpace: 'display-srgb',
    adjustments: { exposure: 99, contrast: -2, saturation: 0.5, futureField: 7 },
    extra: true
  })
  assert.equal(g.adjustments.exposure, 5)
  assert.equal(g.adjustments.contrast, -1)
  assert.equal(g.adjustments.saturation, 0.5)
  assert.equal(g.adjustments.temperature, 0)
  assert.equal((g.adjustments as { futureField?: unknown }).futureField, undefined)
})

test('CPU apply: identity is a no-op; non-identity changes pixels (COLOUR-K5)', () => {
  const buf = new Uint8ClampedArray([10, 20, 30, 255, 1, 2, 3, 255])
  const out = applyGradeRgba8IdentityOnly(buf, identityGrade())
  assert.equal(out, buf)
  const graded = new Uint8ClampedArray([64, 64, 64, 255])
  applyGradeRgba8IdentityOnly(graded, cleanGradeSpec({ adjustments: { exposure: 1 } }))
  assert.ok(graded[0]! > 100)
  assert.equal(graded[3], 255)
})

test('StageColour readers default to SDR display-referred edit', () => {
  const edit = sdrDisplayStageColour('edit')
  assert.equal(edit.transfer, 'sdr')
  assert.equal(edit.primaries, 'rec709')
  assert.equal(edit.space, 'display-srgb')
  assert.equal(edit.precision, 8)
  assert.equal(defaultStageColour('preview').space, 'display-srgb')
  assert.equal(hdrPreviewAllowed(), false)
  const cleaned = readStageColour({ stage: 'export', precision: 10, chroma: '4:2:2', transfer: 'pq', primaries: 'rec2020', space: 'linear-light', alpha: 'none' })
  assert.equal(cleaned.transfer, 'pq')
  assert.equal(cleaned.precision, 10)
  assert.deepEqual(readStageColour(null), sdrDisplayStageColour('edit'))
})

test('VOR grade.adjust stub: display-rgb8, not in OPERATIONS, looks unchanged', () => {
  const op = gradeOperation('grade.adjust')
  assert.ok(op)
  assert.equal(op!.colourSpace, 'display-rgb8')
  assert.equal(gradeOpColourSpace(), 'display-rgb8')
  assert.equal(op!.group, 'grade')
  assert.equal(op!.params.length, 10)
  assert.ok(GRADE_OPERATIONS.some((o) => o.id === 'grade.adjust'))
  assert.equal(operation('grade.adjust'), undefined)
  assert.ok(!OPERATIONS.some((o) => o.id.startsWith('grade.')))
  assert.ok(operation('look.sepia'))
  assert.equal(operation('look.sepia')!.colourSpace, 'display-rgb8')
  for (const i of op!.impls) {
    assert.ok(existsSync(i.file), i.file)
    assert.ok(readFileSync(i.file, 'utf8').includes(i.symbol), i.symbol)
  }
})

test('serialize helpers: omit identity; old golden fixtures → identity', () => {
  assert.equal(gradeSpecForSave(identityGrade()), undefined)
  assert.equal(gradeSpecForSave(null), undefined)
  const graded = cleanGradeSpec({ adjustments: { contrast: 0.25 } })
  assert.deepEqual(gradeSpecForSave(graded)?.adjustments.contrast, 0.25)

  assert.ok(isIdentityGrade(parseGradeSpec(undefined)))
  assert.ok(isIdentityGrade(gradeFromProjectFields({ version: 4 })))

  const golden = 'test/fixtures/projects-golden/v4-current.json'
  assert.ok(existsSync(golden))
  const raw = JSON.parse(readFileSync(golden, 'utf8')) as unknown
  assert.ok(isIdentityGrade(gradeFromProjectFields(raw)))
  assert.ok(!('grade' in (raw as object)))

  for (const name of ['v1-legacy-session.json', 'v2-legacy-session.json', 'v3-with-arrangement.json', 'v4-unknown-music.json']) {
    const p = `test/fixtures/projects-golden/${name}`
    const j = JSON.parse(readFileSync(p, 'utf8')) as unknown
    assert.ok(isIdentityGrade(gradeFromProjectFields(j)), name)
  }
})
