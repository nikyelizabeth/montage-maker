/**
 * COLOUR-parity: preview CPU path vs export bake (shared K5/K6/SF12 maths).
 * Gate: ARCH-3 mean absolute difference < 3 (0..255). Identity grade/LUT = no change.
 * Does not invent a second converter — consumes bakeGradeLut / sampleLut3d / applyUserLut / exportGradeAsCube.
 */
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import sharp from 'sharp'
import { applyGradeRgba8, bakeGradeLut, GRADE_LUT_SIZE, sampleLut3d } from '../src/shared/colour/bake'
import { builtinLut } from '../src/shared/colour/builtinLuts'
import { exportGradeAsCube } from '../src/shared/colour/cubeExport'
import { parseCube, type ParsedCube } from '../src/shared/colour/cubeParse'
import { cleanGradeSpec, identityGrade } from '../src/shared/colour/gradeSpec'
import {
  EXPORT_HDR_WITH_GRADE_ORDER_QUOTE,
  PREVIEW_ORDER_QUOTE
} from '../src/shared/colour/hdrGradeOrder'
import { HDR_PREVIEW_ALLOWED } from '../src/shared/colour/policy'
import { applyUserLutRgba8, sampleUserLut } from '../src/shared/colour/userLut'

const FIX = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'colour')
const CHART_PNG = path.join(FIX, 'reference-chart.png')
/** ARCH-3 / colour-policy §7 gate (0..255). */
const MEAN_ABS_GATE = 3

type PatchSpec = {
  width: number
  height: number
  patches: number[][]
  cols: number
  patchW: number
  patchH: number
}

function ensureChart(): PatchSpec {
  const spec = JSON.parse(readFileSync(path.join(FIX, 'patches.json'), 'utf8')) as PatchSpec
  if (!existsSync(CHART_PNG)) {
    const r = spawnSync(process.execPath, [path.join(FIX, 'write-reference-chart.mjs')], {
      cwd: process.cwd(),
      encoding: 'utf8'
    })
    assert.equal(r.status, 0, `chart gen failed: ${r.stderr || r.stdout}`)
  }
  assert.ok(existsSync(CHART_PNG), 'reference-chart.png missing')
  return spec
}

async function loadChartRgba(): Promise<{ rgba: Uint8ClampedArray; w: number; h: number }> {
  const spec = ensureChart()
  const { data, info } = await sharp(CHART_PNG).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  assert.equal(info.width, spec.width)
  assert.equal(info.height, spec.height)
  return { rgba: new Uint8ClampedArray(data), w: info.width, h: info.height }
}

/** Mean abs RGB diff 0..255 (alpha ignored). */
function meanAbsDiff(a: Uint8ClampedArray | Uint8Array, b: Uint8ClampedArray | Uint8Array): number {
  assert.equal(a.length, b.length)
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

function cloneRgba(src: Uint8ClampedArray): Uint8ClampedArray {
  return new Uint8ClampedArray(src)
}

/** Export-path grade: sample the shared bake lattice (FFmpeg lut3d approximation). */
function exportGradeRgba8(src: Uint8ClampedArray, grade: ReturnType<typeof cleanGradeSpec>, size = GRADE_LUT_SIZE): Uint8ClampedArray {
  const lut = bakeGradeLut(grade, size)
  const out = new Uint8ClampedArray(src.length)
  const n = (src.length / 4) | 0
  for (let i = 0; i < n; i++) {
    const o = i * 4
    const [r, g, b] = sampleLut3d(lut, size, src[o]! / 255, src[o + 1]! / 255, src[o + 2]! / 255)
    out[o] = Math.round(r * 255)
    out[o + 1] = Math.round(g * 255)
    out[o + 2] = Math.round(b * 255)
    out[o + 3] = src[o + 3]!
  }
  return out
}

/** Intensity-baked lattice like ensureUserLutCube (K6 export). */
function intensityBakedCube(cube: ParsedCube, intensity: number): ParsedCube {
  const t = Math.max(0, Math.min(1, intensity))
  const s = cube.size
  const max = s - 1
  const data = new Float32Array(cube.data.length)
  let p = 0
  for (let bi = 0; bi < s; bi++) {
    const b = bi / max
    for (let gi = 0; gi < s; gi++) {
      const g = gi / max
      for (let ri = 0; ri < s; ri++) {
        const r = ri / max
        const lr = cube.data[p]!
        const lg = cube.data[p + 1]!
        const lb = cube.data[p + 2]!
        data[p] = r + (lr - r) * t
        data[p + 1] = g + (lg - g) * t
        data[p + 2] = b + (lb - b) * t
        p += 3
      }
    }
  }
  return { ...cube, data }
}

function exportUserLutRgba8(src: Uint8ClampedArray, cube: ParsedCube, intensity: number): Uint8ClampedArray {
  const baked = intensityBakedCube(cube, intensity)
  const out = new Uint8ClampedArray(src.length)
  const n = (src.length / 4) | 0
  for (let i = 0; i < n; i++) {
    const o = i * 4
    const [r, g, b] = sampleUserLut(baked, src[o]! / 255, src[o + 1]! / 255, src[o + 2]! / 255)
    out[o] = Math.round(r * 255)
    out[o + 1] = Math.round(g * 255)
    out[o + 2] = Math.round(b * 255)
    out[o + 3] = src[o + 3]!
  }
  return out
}

function applyPreviewPipeline(
  src: Uint8ClampedArray,
  opts: {
    grade?: ReturnType<typeof cleanGradeSpec>
    cube?: ParsedCube | null
    intensity?: number
    order?: 'grade-then-lut' | 'lut-then-grade'
  }
): Uint8ClampedArray {
  const out = cloneRgba(src)
  const grade = opts.grade
  const cube = opts.cube
  const intensity = opts.intensity ?? 1
  const gradeFirst = (opts.order ?? 'grade-then-lut') !== 'lut-then-grade'
  const runGrade = (): void => {
    if (grade) applyGradeRgba8(out, grade)
  }
  const runLut = (): void => {
    if (cube) applyUserLutRgba8(out, cube, intensity)
  }
  if (gradeFirst) {
    runGrade()
    runLut()
  } else {
    runLut()
    runGrade()
  }
  return out
}

function applyExportPipeline(
  src: Uint8ClampedArray,
  opts: {
    grade?: ReturnType<typeof cleanGradeSpec>
    cube?: ParsedCube | null
    intensity?: number
    order?: 'grade-then-lut' | 'lut-then-grade'
  }
): Uint8ClampedArray {
  const grade = opts.grade
  const cube = opts.cube
  const intensity = opts.intensity ?? 1
  const gradeFirst = (opts.order ?? 'grade-then-lut') !== 'lut-then-grade'
  let cur = cloneRgba(src)
  const runGrade = (): void => {
    if (grade) cur = exportGradeRgba8(cur, grade)
  }
  const runLut = (): void => {
    if (cube) cur = exportUserLutRgba8(cur, cube, intensity)
  }
  if (gradeFirst) {
    runGrade()
    runLut()
  } else {
    runLut()
    runGrade()
  }
  return cur
}

test('identity grade leaves chart unchanged (preview + export bake)', async () => {
  const { rgba } = await loadChartRgba()
  const g = identityGrade()
  const preview = applyGradeRgba8(cloneRgba(rgba), g)
  const exportPath = exportGradeRgba8(rgba, g)
  assert.equal(meanAbsDiff(preview, rgba), 0)
  assert.equal(meanAbsDiff(exportPath, rgba), 0)
})

test('identity builtin LUT leaves chart unchanged', async () => {
  const { rgba } = await loadChartRgba()
  const id = builtinLut('identity').cube
  const preview = applyUserLutRgba8(cloneRgba(rgba), id, 1)
  const exportPath = exportUserLutRgba8(rgba, id, 1)
  assert.equal(meanAbsDiff(preview, rgba), 0)
  assert.ok(meanAbsDiff(exportPath, rgba) < MEAN_ABS_GATE, `identity export mean ${meanAbsDiff(exportPath, rgba)}`)
})

test('grade-only: preview CPU vs export lut bake meanAbsDiff < 3', async () => {
  const { rgba } = await loadChartRgba()
  const grade = cleanGradeSpec({
    adjustments: { exposure: 0.6, contrast: 0.25, saturation: 0.2, temperature: -0.15 }
  })
  const preview = applyGradeRgba8(cloneRgba(rgba), grade)
  const exportPath = exportGradeRgba8(rgba, grade, GRADE_LUT_SIZE)
  const mean = meanAbsDiff(preview, exportPath)
  assert.ok(mean < MEAN_ABS_GATE, `grade meanAbsDiff ${mean} (gate ${MEAN_ABS_GATE})`)
  // Non-identity must actually change the picture
  assert.ok(meanAbsDiff(preview, rgba) > 0.5, 'grade should change chart')
})

test('LUT-only soft-contrast: preview vs intensity-baked export meanAbsDiff < 3', async () => {
  const { rgba } = await loadChartRgba()
  const soft = builtinLut('soft-contrast').cube
  for (const intensity of [1, 0.5]) {
    const preview = applyUserLutRgba8(cloneRgba(rgba), soft, intensity)
    const exportPath = exportUserLutRgba8(rgba, soft, intensity)
    const mean = meanAbsDiff(preview, exportPath)
    assert.ok(mean < MEAN_ABS_GATE, `LUT intensity ${intensity} meanAbsDiff ${mean}`)
  }
})

test('grade + LUT both orders: preview vs export meanAbsDiff < 3', async () => {
  const { rgba } = await loadChartRgba()
  const grade = cleanGradeSpec({ adjustments: { exposure: 0.4, saturation: 0.3, tint: 0.1 } })
  const soft = builtinLut('soft-contrast').cube
  for (const order of ['grade-then-lut', 'lut-then-grade'] as const) {
    const preview = applyPreviewPipeline(rgba, { grade, cube: soft, intensity: 0.85, order })
    const exportPath = applyExportPipeline(rgba, { grade, cube: soft, intensity: 0.85, order })
    const mean = meanAbsDiff(preview, exportPath)
    assert.ok(mean < MEAN_ABS_GATE, `${order} meanAbsDiff ${mean}`)
  }
})

test('SF12 exportGradeAsCube re-apply ≈ preview grade+LUT (meanAbsDiff < 3)', async () => {
  const { rgba } = await loadChartRgba()
  const grade = cleanGradeSpec({ adjustments: { contrast: 0.35, shadows: 0.2, temperature: 0.25 } })
  const soft = builtinLut('cool-shadows').cube
  const preview = applyPreviewPipeline(rgba, { grade, cube: soft, intensity: 1, order: 'grade-then-lut' })
  const cubeText = exportGradeAsCube(grade, {
    size: 33,
    userLut: soft,
    userLutIntensity: 1,
    order: 'grade-then-lut'
  })
  const baked = parseCube(cubeText)
  const viaSf12 = applyUserLutRgba8(cloneRgba(rgba), baked, 1)
  const mean = meanAbsDiff(preview, viaSf12)
  assert.ok(mean < MEAN_ABS_GATE, `SF12 round-trip meanAbsDiff ${mean}`)
})

test('HDR preview stays tone-mapped SDR; HDR export vs preview is a known difference', () => {
  assert.equal(HDR_PREVIEW_ALLOWED, false)
  assert.match(PREVIEW_ORDER_QUOTE, /tonemap-hdr-to-sdr → display-referred-grade/)
  assert.match(EXPORT_HDR_WITH_GRADE_ORDER_QUOTE, /tonemap-hdr-to-sdr → display-referred-grade/)
  // Documented COLOUR-HDR: parity compares SDR preview to SDR export; native HDR export
  // without grade differs from tone-mapped preview (not gated here).
})

test('reference chart fixture is present and sized', async () => {
  const spec = ensureChart()
  const meta = await sharp(CHART_PNG).metadata()
  assert.equal(meta.width, spec.width)
  assert.equal(meta.height, spec.height)
  assert.equal(spec.patches.length, spec.cols * (spec.height / (spec.patchH || 16)))
})
