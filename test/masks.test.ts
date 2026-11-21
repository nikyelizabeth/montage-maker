import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import ffmpegStatic from 'ffmpeg-static'
import {
  applyMasksRgba,
  arrangementMaskExportNotices,
  arrangementUsesVectorMasks,
  MASK_EXPORT_NOTICE_KEYFRAMED,
  MASK_EXPORT_NOTICE_SHAPE,
  maskExportGaps,
  cleanMask,
  cleanMasks,
  defaultEllipseMask,
  defaultPolygonMask,
  defaultRectMask,
  drawMaskGray,
  ffMasks,
  maskCoverageAt,
  masksActive,
  masksCachePart,
  masksGeQCapable,
  samplePrimaryMask,
  setMasks,
  stackCoverageAt,
  VECTOR_MASK_FEATURE,
  type VectorMask
} from '../src/shared/montage/maskOps'
import type { Arrangement } from '../src/shared/montage/model'
import { KF_ALLOWED } from '../src/shared/montage/keyframes'
import { KNOWN_FEATURES } from '../src/shared/montage/migrate'
import { operation } from '../src/shared/vor/registry'

const vendor = path.join(process.cwd(), 'vendor/ffmpeg/ffmpeg.exe')
const FFMPEG_BIN = existsSync(vendor) ? vendor : (ffmpegStatic as unknown as string)

test('KNOWN_FEATURES lists vector-masks', () => {
  assert.ok(KNOWN_FEATURES.includes(VECTOR_MASK_FEATURE))
})

test('VOR mask.vector is registered with shared impl symbols', () => {
  const op = operation('mask.vector')
  assert.ok(op)
  assert.equal(op!.group, 'mask')
  assert.ok(op!.impls.some((i) => i.symbol === 'applyMasksRgba'))
  assert.ok(op!.impls.some((i) => i.symbol === 'ffMasks'))
})

test('KF_ALLOWED includes primary mask props for clip/panel/layer', () => {
  for (const kind of ['clip', 'panel', 'layer'] as const) {
    for (const p of ['maskX', 'maskY', 'maskW', 'maskH', 'maskFeather', 'maskOpacity'] as const) {
      assert.ok(KF_ALLOWED[kind].includes(p), `${kind} missing ${p}`)
    }
  }
})

test('cleanMasks: junk drops; rect keeps lean defaults; polygon needs 3 points', () => {
  assert.equal(cleanMasks(undefined), undefined)
  assert.equal(cleanMasks([]), undefined)
  assert.equal(cleanMasks([{ shape: 'nope' }]), undefined)
  assert.deepEqual(cleanMask({ shape: 'rect' }), { id: 'm0', shape: 'rect', x: 0.1, y: 0.1, w: 0.8, h: 0.8 })
  assert.equal(cleanMask({ shape: 'polygon', points: [{ x: 0, y: 0 }, { x: 1, y: 0 }] }), null)
  const poly = cleanMask({
    shape: 'polygon',
    id: 'p1',
    points: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0.5, y: 1 }
    ],
    garbage: true,
    invert: true,
    feather: 0.2
  })
  assert.equal(poly?.garbage, true)
  assert.equal(poly?.invert, true)
  assert.equal(poly?.feather, 0.2)
  assert.equal(masksActive(cleanMasks([defaultRectMask()])), true)
})

test('overlayMask semantics stay distinct: OverlayMask holes are not VectorMask', () => {
  // Documented invariant: clip.overlayMask boolean ≠ clip.masks vector stack.
  const host: { overlayMask?: boolean; masks?: VectorMask[] } = { overlayMask: true }
  setMasks(host, [defaultRectMask()])
  assert.equal(host.overlayMask, true)
  assert.equal(host.masks?.length, 1)
  setMasks(host, null)
  assert.equal(host.masks, undefined)
  assert.equal(host.overlayMask, true)
})

test('rect coverage: centre inside, corner outside; invert flips; garbage subtracts', () => {
  const rect = defaultRectMask()
  assert.ok(maskCoverageAt(0.5, 0.5, rect) > 0.9)
  assert.equal(maskCoverageAt(0.01, 0.01, rect), 0)
  const inv = { ...rect, invert: true }
  assert.equal(maskCoverageAt(0.5, 0.5, inv), 0)
  assert.ok(maskCoverageAt(0.01, 0.01, inv) > 0.9)
  const add = defaultRectMask('a')
  const hole: VectorMask = { ...defaultEllipseMask('g'), garbage: true, x: 0.35, y: 0.35, w: 0.3, h: 0.3 }
  assert.ok(stackCoverageAt(0.5, 0.5, [add, hole]) < stackCoverageAt(0.5, 0.5, [add]))
})

test('polygon covers triangle interior', () => {
  const poly = defaultPolygonMask()
  assert.ok(maskCoverageAt(0.5, 0.6, poly) > 0.5)
  assert.equal(maskCoverageAt(0.05, 0.05, poly), 0)
})

test('applyMasksRgba zeros alpha outside rect; drawMaskGray matches centre', () => {
  const rect = defaultRectMask()
  const w = 32
  const h = 32
  const buf = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < buf.length; i += 4) {
    buf[i] = 255
    buf[i + 1] = 255
    buf[i + 2] = 255
    buf[i + 3] = 255
  }
  applyMasksRgba(buf, w, h, [rect])
  const cx = Math.floor(w / 2)
  const cy = Math.floor(h / 2)
  assert.equal(buf[(cy * w + cx) * 4 + 3], 255)
  assert.equal(buf[3], 0)
  const gray = drawMaskGray(w, h, [rect])
  assert.equal(gray[cy * w + cx], 255)
  assert.equal(gray[0], 0)
})

test('samplePrimaryMask applies K1 props to first mask only', () => {
  const list = [defaultRectMask('a'), defaultEllipseMask('b')]
  const sampled = samplePrimaryMask(list, { maskX: 0.2, maskOpacity: 0.5 })!
  assert.equal(sampled[0]!.x, 0.2)
  assert.equal(sampled[0]!.opacity, 0.5)
  assert.equal(sampled[1]!.shape, 'ellipse')
  assert.notEqual(sampled[0], list[0])
})

test('ffMasks empty when off or polygon; geq for rect; masksCachePart stable', () => {
  assert.equal(ffMasks(undefined), '')
  assert.equal(masksGeQCapable([defaultPolygonMask()]), false)
  assert.equal(ffMasks([defaultPolygonMask()]), '')
  const graph = ffMasks([defaultRectMask()])
  assert.ok(graph.startsWith('format=rgba,geq='))
  assert.ok(graph.includes('alpha(X,Y)'))
  assert.ok(masksCachePart([defaultRectMask()]).includes('rect:'))
})

test('arrangementUsesVectorMasks scans layers, panels and clips', () => {
  const empty = { layers: [], scenes: [{ panels: [{ clips: [{}] }] }] } as unknown as Arrangement
  assert.equal(arrangementUsesVectorMasks(empty), false)
  const withClip = {
    layers: [],
    scenes: [{ panels: [{ clips: [{ masks: [defaultRectMask()] }] }] }]
  } as unknown as Arrangement
  assert.equal(arrangementUsesVectorMasks(withClip), true)
})

test('FFmpeg accepts geq mask on a solid colour (smoke)', () => {
  if (!FFMPEG_BIN) return
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-masks-'))
  try {
    const out = path.join(dir, 'out.png')
    const filter = ffMasks([{ ...defaultRectMask(), feather: 0 }])
    assert.ok(filter)
    const r = spawnSync(
      FFMPEG_BIN,
      ['-y', '-f', 'lavfi', '-i', 'color=c=white:s=64x64:d=0.04', '-vf', filter, '-frames:v', '1', out],
      { encoding: 'utf8' }
    )
    assert.equal(r.status, 0, r.stderr?.slice(-400))
    assert.ok(existsSync(out))
    assert.ok(readFileSync(out).length > 32)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// FIX-REVIEW-1.6.22-ml: preview/export differences are always said (never silent).
test('export notices: polygon/Bezier masks on a clip, panel and layer are warned about', () => {
  const poly = [defaultPolygonMask('p')]
  const mk = (a: object): Arrangement => ({ layers: [], scenes: [{ panels: [{ clips: [{}] }] }], ...a }) as unknown as Arrangement
  assert.deepEqual(arrangementMaskExportNotices(mk({ scenes: [{ panels: [{ clips: [{ masks: poly }] }] }] })), [MASK_EXPORT_NOTICE_SHAPE])
  assert.deepEqual(arrangementMaskExportNotices(mk({ scenes: [{ panels: [{ masks: poly, clips: [] }] }] })), [MASK_EXPORT_NOTICE_SHAPE])
  assert.deepEqual(arrangementMaskExportNotices(mk({ layers: [{ masks: poly }] })), [MASK_EXPORT_NOTICE_SHAPE])
  assert.deepEqual(arrangementMaskExportNotices(mk({ layers: [{ masks: [defaultRectMask()] }] })), [])
})

test('export notices: keyframed mask values are warned about, plain static rect is not', () => {
  const kf = { maskX: [{ t: 0, v: 0.1 }, { t: 1, v: 0.5 }] }
  assert.deepEqual(maskExportGaps([defaultRectMask()], kf), { shape: false, keyframed: true })
  assert.deepEqual(maskExportGaps([defaultRectMask()], {}), { shape: false, keyframed: false })
  assert.deepEqual(maskExportGaps(undefined, kf), { shape: false, keyframed: false })
  const a = { layers: [], scenes: [{ panels: [{ clips: [{ masks: [defaultRectMask()], kf }] }] }] } as unknown as Arrangement
  assert.deepEqual(arrangementMaskExportNotices(a), [MASK_EXPORT_NOTICE_KEYFRAMED])
})
