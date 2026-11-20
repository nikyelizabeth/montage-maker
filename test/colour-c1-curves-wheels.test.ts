/**
 * COLOUR-C1: curves + lift/gamma/gain wheels on shared GradeSpec bake path.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyGradeRgba8, bakeGradeLut, gradeCacheKey, sampleLut3d } from '../src/shared/colour/bake'
import { evalToneCurve, HUE_VS_SAT_DEFERRED, isIdentityCurves } from '../src/shared/colour/gradeCurves'
import {
  cleanGradeSpec,
  gradeForClipSave,
  identityGrade,
  isIdentityGrade,
  applyFullGradeRgb01
} from '../src/shared/colour/gradeSpec'
import { isIdentityWheels } from '../src/shared/colour/gradeWheels'
import { gradeOf, hasGrade, setClipGrade } from '../src/shared/colour/clipGrade'
import { gradeFromProjectFields } from '../src/shared/montage/gradeSerialize'

const MEAN_ABS_GATE = 3

function meanAbs(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let sum = 0
  let n = 0
  for (let i = 0; i < a.length; i += 4) {
    sum += Math.abs(a[i]! - b[i]!)
    sum += Math.abs(a[i + 1]! - b[i + 1]!)
    sum += Math.abs(a[i + 2]! - b[i + 2]!)
    n += 3
  }
  return sum / n
}

test('old project without curves/wheels opens as identity extras', () => {
  const g = cleanGradeSpec({ version: 1, workingSpace: 'display-srgb', adjustments: { exposure: 0.5 } })
  assert.ok(g.curves && isIdentityCurves(g.curves))
  assert.ok(g.wheels && isIdentityWheels(g.wheels))
  assert.equal(g.adjustments.exposure, 0.5)
  assert.ok(isIdentityGrade(gradeFromProjectFields({ version: 4 })))
  assert.ok(!hasGrade({}))
})

test('tone curve eval: linear identity; mid lift changes mid grey', () => {
  const lin = { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }
  assert.equal(evalToneCurve(lin, 0.5), 0.5)
  const lift = { points: [{ x: 0, y: 0 }, { x: 0.5, y: 0.7 }, { x: 1, y: 1 }] }
  assert.ok(evalToneCurve(lift, 0.5) > 0.65)
})

test('lift wheel brightens shadows; gain brightens highlights; gamma bends mid', () => {
  const lift = cleanGradeSpec({
    wheels: { lift: { r: 0.3, g: 0.3, b: 0.3, master: 0 }, gamma: { r: 0, g: 0, b: 0, master: 0 }, gain: { r: 0, g: 0, b: 0, master: 0 } }
  })
  const [lr] = applyFullGradeRgb01(0.2, 0.2, 0.2, lift)
  assert.ok(lr > 0.2, `lift shadow got ${lr}`)

  const gain = cleanGradeSpec({
    wheels: { lift: { r: 0, g: 0, b: 0, master: 0 }, gamma: { r: 0, g: 0, b: 0, master: 0 }, gain: { r: 0.4, g: 0.4, b: 0.4, master: 0 } }
  })
  const [gr] = applyFullGradeRgb01(0.8, 0.8, 0.8, gain)
  assert.ok(gr > 0.8, `gain highlight got ${gr}`)

  const gamma = cleanGradeSpec({
    wheels: { lift: { r: 0, g: 0, b: 0, master: 0 }, gamma: { r: 0, g: 0, b: 0, master: 0.35 }, gain: { r: 0, g: 0, b: 0, master: 0 } }
  })
  const [mid] = applyFullGradeRgb01(0.5, 0.5, 0.5, gamma)
  assert.ok(Math.abs(mid - 0.5) > 0.02, `gamma mid got ${mid}`)
})

test('curves persist on clip via setClipGrade; reset clears', () => {
  const c: { grade?: ReturnType<typeof cleanGradeSpec> } = {}
  const grade = cleanGradeSpec({
    curves: { rgb: { points: [{ x: 0, y: 0 }, { x: 0.5, y: 0.6 }, { x: 1, y: 1 }] }, r: { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }, g: { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }, b: { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] } },
    wheels: { lift: { r: 0, g: 0, b: 0, master: 0.1 }, gamma: { r: 0, g: 0, b: 0, master: 0 }, gain: { r: 0, g: 0, b: 0, master: 0 } }
  })
  setClipGrade(c, grade)
  assert.ok(hasGrade(c))
  const back = gradeOf(c)
  assert.ok(back.curves && !isIdentityCurves(back.curves))
  assert.ok(back.wheels && !isIdentityWheels(back.wheels))
  assert.equal(back.wheels!.lift.master, 0.1)
  const saved = gradeForClipSave(back)
  assert.ok(saved?.curves)
  assert.ok(saved?.wheels)
  setClipGrade(c, identityGrade())
  assert.equal(c.grade, undefined)
})

test('gradeCacheKey includes wheels/curves; empty for identity', () => {
  assert.equal(gradeCacheKey(identityGrade()), '')
  const g = cleanGradeSpec({
    wheels: { lift: { r: 0.2, g: 0, b: 0, master: 0 }, gamma: { r: 0, g: 0, b: 0, master: 0 }, gain: { r: 0, g: 0, b: 0, master: 0 } }
  })
  assert.match(gradeCacheKey(g), /:w:/)
})

test('preview CPU vs export LUT bake parity for curves+wheels (mean abs < 3)', () => {
  const grade = cleanGradeSpec({
    adjustments: { exposure: 0.25, contrast: 0.1 },
    wheels: {
      lift: { r: 0.05, g: 0, b: -0.05, master: 0.05 },
      gamma: { r: 0, g: 0, b: 0, master: 0.1 },
      gain: { r: 0, g: 0.05, b: 0, master: 0 }
    },
    curves: {
      rgb: { points: [{ x: 0, y: 0 }, { x: 0.5, y: 0.55 }, { x: 1, y: 1 }] },
      r: { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
      g: { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] },
      b: { points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }
    }
  })
  const src = new Uint8ClampedArray(64 * 64 * 4)
  for (let i = 0; i < 64 * 64; i++) {
    const o = i * 4
    const v = (i * 17) % 256
    src[o] = v
    src[o + 1] = (v * 3) % 256
    src[o + 2] = (v * 7) % 256
    src[o + 3] = 255
  }
  const preview = new Uint8ClampedArray(src)
  applyGradeRgba8(preview, grade)
  const lut = bakeGradeLut(grade, 17)
  const exportBuf = new Uint8ClampedArray(src.length)
  for (let i = 0; i < src.length; i += 4) {
    const [r, g, b] = sampleLut3d(lut, 17, src[i]! / 255, src[i + 1]! / 255, src[i + 2]! / 255)
    exportBuf[i] = Math.round(r * 255)
    exportBuf[i + 1] = Math.round(g * 255)
    exportBuf[i + 2] = Math.round(b * 255)
    exportBuf[i + 3] = 255
  }
  const mad = meanAbs(preview, exportBuf)
  assert.ok(mad < MEAN_ABS_GATE, `preview vs export mean abs ${mad} (gate ${MEAN_ABS_GATE})`)
})

test('hue-vs-saturation deferred constant is honest', () => {
  assert.match(HUE_VS_SAT_DEFERRED, /coming later/i)
})
