import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import ffmpegStatic from 'ffmpeg-static'
import sharp from 'sharp'
import { drawnMaskSteps, ensureMaskPng, ensureMaskSequence } from '../src/main/maskPng'
import { cornerMask } from '../src/main/panelEdgesGraph'
import { sceneGraph } from '../src/main/sceneGraph'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'
import { scenePlans } from './sceneFixture'
import {
  applyMasksRgba,
  drawnMaskKey,
  drawnMaskSize,
  ffDrawnMaskSteps,
  masksNeedDrawn,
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
  sampleMasksAt,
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

// FIX-REVIEW-1.6.22-ml-export: polygon/Bezier masks are exported (drawn gray PNG + alphamerge), so no shape notice remains.
test('export notices: polygon/Bezier masks on a clip, panel and layer no longer warn (they are exported)', () => {
  const poly = [defaultPolygonMask('p')]
  const mk = (a: object): Arrangement => ({ layers: [], scenes: [{ panels: [{ clips: [{}] }] }], ...a }) as unknown as Arrangement
  assert.deepEqual(arrangementMaskExportNotices(mk({ scenes: [{ panels: [{ clips: [{ masks: poly }] }] }] })), [])
  assert.deepEqual(arrangementMaskExportNotices(mk({ scenes: [{ panels: [{ masks: poly, clips: [] }] }] })), [])
  assert.deepEqual(arrangementMaskExportNotices(mk({ layers: [{ masks: poly }] })), [])
  assert.deepEqual(arrangementMaskExportNotices(mk({ layers: [{ masks: [defaultRectMask()] }] })), [])
  assert.ok(MASK_EXPORT_NOTICE_SHAPE.length > 0, 'the notice text stays available for any future gap')
})

test('drawn mask steps: alphamerge of a gray PNG, unique pads, escaped path, masksNeedDrawn only for polygon/Bezier', () => {
  assert.equal(masksNeedDrawn([defaultPolygonMask('p')]), true)
  assert.equal(masksNeedDrawn([defaultRectMask()]), false)
  assert.equal(masksNeedDrawn(undefined), false)
  const steps = ffDrawnMaskSteps('C:\\work\\mask_1.png', 320, 180, 'x')
  assert.ok(steps.includes('alphamerge'))
  assert.ok(steps.includes('movie=filename=C\\\\:/work/mask_1.png'))
  assert.ok(steps.includes('scale=320:180'))
  assert.notEqual(ffDrawnMaskSteps('a.png', 1, 1, 'x0'), ffDrawnMaskSteps('a.png', 1, 1, 'x1'))
  assert.deepEqual(drawnMaskSize(3840, 2160), { w: 1280, h: 720 })
  assert.deepEqual(drawnMaskSize(640, 360), { w: 640, h: 360 })
  assert.notEqual(drawnMaskKey([defaultPolygonMask('p')], 640, 360), drawnMaskKey([defaultPolygonMask('p')], 800, 360))
})

test('filter plan: a polygon mask on a panel yields an alphamerge step (not dropped)', () => {
  const { plans, files } = scenePlans({}, ['2x1'], 2)
  const sc = plans[0]!
  const lane = sc.timeline.lanes[0]!
  lane.masks = [defaultPolygonMask('p')]
  assert.throws(() => sceneGraph(sc, files[0]!, DEFAULT_RENDER_SETTINGS), /drawn mask file/)
  sc.maskFiles = new Map([[lane.panel, 'C:/work/mask_a.png']])
  const g = sceneGraph(sc, files[0]!, { ...DEFAULT_RENDER_SETTINGS, fps: 30, resolution: '1920x1080' })
  assert.ok(g.graph.includes('alphamerge'), g.graph)
  assert.ok(g.graph.includes('movie=filename=C\\\\:/work/mask_a.png'))
  const renamed = sceneGraph(sc, files[0]!, { ...DEFAULT_RENDER_SETTINGS, fps: 30, resolution: '1920x1080' }, 0, 'A')
  assert.ok(renamed.graph.includes(`[Amk${lane.panel}a]`), 'pads are renamed per scene')
})

test('filter plan: a rounded-edge panel keeps its rect and polygon masks (multiplied into the corner mask)', () => {
  for (const masks of [[defaultRectMask()], [defaultPolygonMask('p')]]) {
    const { plans, files } = scenePlans({}, ['2x1'], 2)
    const sc = plans[0]!
    const lane = sc.timeline.lanes[0]!
    lane.edges = { radius: 24 } as typeof lane.edges
    lane.masks = masks
    sc.maskFiles = new Map([[lane.panel, 'C:/work/mask_a.png']])
    const g = sceneGraph(sc, files[0]!, { ...DEFAULT_RENDER_SETTINGS, fps: 30, resolution: '1920x1080' })
    const n = lane.panel
    assert.ok(g.graph.includes(`[fkb${n}]alphaextract`), g.graph)
    assert.ok(g.graph.includes(`[mc${n}][fkc${n}]blend=all_mode=multiply`), g.graph)
    assert.ok(g.graph.includes(`[fka${n}][m${n}]alphamerge[p${n}]`), g.graph)
    assert.ok(masks[0]!.shape === 'rect' ? g.graph.includes('geq=') : g.graph.includes('mask_a.png'))
  }
})

test('filter plan: the clip / overlay / adjustment mask helper writes a gray PNG and yields alphamerge steps', async () => {
  // overlays.ts and render.ts build their clip, overlay-layer and adjustment-layer steps with this helper (they need the
  // Electron image worker, so node:test loads the helper they share instead).
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-maskplan-'))
  try {
    const steps = await drawnMaskSteps(dir, [defaultPolygonMask('p'), defaultEllipseMask('e')], 400, 300, 'o3')
    assert.ok(steps.includes('alphamerge'))
    assert.ok(steps.includes('[mko3a]') && steps.includes('scale=400:300'))
    const pngs = readdirSync(dir).filter((n) => /^mask_.*\.png$/.test(n))
    assert.equal(pngs.length, 1, 'one gray mask PNG was written')
    const meta = await sharp(path.join(dir, pngs[0]!)).metadata()
    assert.equal(meta.channels, 1)
    assert.equal(meta.width, 400)
    // Same geometry and size again: the file is reused.
    await drawnMaskSteps(dir, [defaultPolygonMask('p'), defaultEllipseMask('e')], 400, 300, 'o4')
    assert.equal(readdirSync(dir).filter((n) => /^mask_.*\.png$/.test(n)).length, 1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('FFmpeg: drawn polygon mask makes the outside transparent and the inside opaque (smoke)', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-maskdraw-'))
  try {
    const tri: VectorMask = {
      ...defaultPolygonMask('t'),
      feather: 0,
      points: [{ x: 0.5, y: 0.05 }, { x: 0.95, y: 0.95 }, { x: 0.05, y: 0.95 }]
    }
    const png = await ensureMaskPng(dir, [tri], 64, 64)
    const out = path.join(dir, 'out.png')
    const graph = `color=c=white:s=64x64:d=0.04,${ffDrawnMaskSteps(png, 64, 64, 'z')},format=rgba`
    const r = spawnSync(FFMPEG_BIN, ['-y', '-filter_complex', graph, '-frames:v', '1', out], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr?.slice(-600))
    const { data, info } = await sharp(out).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const alphaAt = (x: number, y: number): number => data[(y * info.width + x) * info.channels + 3]!
    assert.equal(alphaAt(2, 2), 0, 'top-left corner is outside the triangle')
    assert.equal(alphaAt(32, 50), 255, 'inside the triangle stays opaque')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('FFmpeg: rounded corners and a drawn mask multiply (outside either is transparent, inside both opaque)', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-maskround-'))
  try {
    const tri: VectorMask = {
      ...defaultPolygonMask('t'),
      feather: 0,
      points: [{ x: 0.5, y: 0.05 }, { x: 0.95, y: 0.95 }, { x: 0.05, y: 0.95 }]
    }
    const png = await ensureMaskPng(dir, [tri], 64, 64)
    const out = path.join(dir, 'out.png')
    const graph = [
      `color=c=white:s=64x64:r=30:d=0.1,${ffDrawnMaskSteps(png, 64, 64, 'r').replace(/^format=yuva420p,split/, 'format=yuva420p,split')},format=yuva420p,split[fa][fb]`,
      '[fb]alphaextract,format=gray[fc]',
      `${cornerMask(64, 64, 20, 255, { fps: 30, hdr: false, gfx: '' } as never)}[mc]`,
      '[mc][fc]blend=all_mode=multiply:shortest=1[m]',
      '[fa][m]alphamerge,format=rgba'
    ].join(';')
    const r = spawnSync(FFMPEG_BIN, ['-y', '-filter_complex', graph, '-frames:v', '1', out], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr?.slice(-600))
    const { data, info } = await sharp(out).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const alphaAt = (x: number, y: number): number => data[(y * info.width + x) * info.channels + 3]!
    assert.equal(alphaAt(1, 1), 0, 'rounded corner is transparent')
    assert.equal(alphaAt(4, 30), 0, 'outside the polygon (inside the rounded rect) is transparent')
    assert.equal(alphaAt(32, 50), 255, 'inside both stays opaque')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('export notices: keyframed mask values are warned about, plain static rect is not', () => {
  const kf = { maskX: [{ t: 0, v: 0.1 }, { t: 1, v: 0.5 }] }
  assert.deepEqual(maskExportGaps([defaultRectMask()], kf), { shape: false, keyframed: true })
  assert.deepEqual(maskExportGaps([defaultRectMask()], {}), { shape: false, keyframed: false })
  assert.deepEqual(maskExportGaps(undefined, kf), { shape: false, keyframed: false })
  // Panel masks are exported per frame (FIX-REVIEW-1.6.22-ml-keyframed-panel): no warning. Layer mask keys are not played
  // by the preview either, so the narrowed notice stays for layers only.
  const a = { layers: [], scenes: [{ panels: [{ masks: [defaultRectMask()], kf, clips: [] }] }] } as unknown as Arrangement
  assert.deepEqual(arrangementMaskExportNotices(a), [])
  const lay = { layers: [{ masks: [defaultRectMask()], kf }], scenes: [] } as unknown as Arrangement
  assert.deepEqual(arrangementMaskExportNotices(lay), [MASK_EXPORT_NOTICE_KEYFRAMED])
  // Clip masks are exported per frame now, so a keyframed clip mask raises no warning.
  const c = { layers: [], scenes: [{ panels: [{ clips: [{ masks: [defaultRectMask()], kf }] }] }] } as unknown as Arrangement
  assert.deepEqual(arrangementMaskExportNotices(c), [])
})

// FIX-REVIEW-1.6.22-ml-keyframed-export: animated mask values export as a per-frame gray PNG sequence.
test('animated mask: ensureMaskSequence writes one PNG per frame equal to the preview sample at three frames', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-maskseq-'))
  try {
    const list: VectorMask[] = [{ ...defaultRectMask(), feather: 0, x: 0.1, y: 0.1, w: 0.4, h: 0.8 }]
    const kf = { maskX: [{ t: 0, v: 0.05, e: { k: 'linear' as const } }, { t: 1, v: 0.55, e: { k: 'linear' as const } }] }
    const fps = 10
    const pattern = await ensureMaskSequence(dir, list, kf, 11, fps, 64, 36)
    assert.match(pattern, /mask_%05d\.png$/)
    const d = drawnMaskSize(64, 36)
    const frame = (i: number): string => pattern.replace('%05d', String(i).padStart(5, '0'))
    for (const i of [0, 5, 10]) {
      const got = await sharp(frame(i)).extractChannel(0).raw().toBuffer()
      const want = drawMaskGray(d.w, d.h, sampleMasksAt(list, kf, i / fps)!)
      assert.deepEqual(Uint8Array.from(got), Uint8Array.from(want), `frame ${i} equals the preview sample`)
    }
    const first = await sharp(frame(0)).extractChannel(0).raw().toBuffer()
    const last = await sharp(frame(10)).extractChannel(0).raw().toBuffer()
    assert.notDeepEqual(Uint8Array.from(first), Uint8Array.from(last), 'first and last frame differ')
    const steps = ffDrawnMaskSteps(pattern, 64, 36, 'k', fps)
    assert.match(steps, /movie=filename=.*mask_%05d\.png:f=image2:format_opts=framerate=10/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// FIX-REVIEW-1.6.22-ml-keyframed-panel: panel masks with animated values use the PNG sequence at the scene fps.
test('filter plan: a keyframed panel rect mask uses the per-frame mask sequence at the export fps', () => {
  const { plans, files } = scenePlans({}, ['2x1'], 2)
  const sc = plans[0]!
  const lane = sc.timeline.lanes[0]!
  lane.masks = [defaultRectMask()]
  sc.maskFiles = new Map([[lane.panel, 'C:/work/maskseq_a/mask_%05d.png']])
  const g = sceneGraph(sc, files[0]!, { ...DEFAULT_RENDER_SETTINGS, fps: 30, resolution: '1920x1080' })
  assert.ok(g.graph.includes('alphamerge'), g.graph)
  assert.match(g.graph, /movie=filename=.*mask_%05d\.png:f=image2:format_opts=framerate=30/)
  assert.ok(!g.graph.includes('geq='), 'the held geq mask is replaced by the sequence')
})

test('FFmpeg: animated mask sequence moves the opaque window between the first and last frame (smoke)', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-maskseq2-'))
  try {
    const list: VectorMask[] = [{ ...defaultRectMask(), feather: 0, x: 0, y: 0, w: 0.4, h: 1 }]
    const kf = { maskX: [{ t: 0, v: 0, e: { k: 'linear' as const } }, { t: 0.5, v: 0.6, e: { k: 'linear' as const } }] }
    const pattern = await ensureMaskSequence(dir, list, kf, 6, 10, 64, 64)
    const graph = `color=c=white:s=64x64:r=10:d=0.6,${ffDrawnMaskSteps(pattern, 64, 64, 'q', 10)},format=rgba`
    const r = spawnSync(FFMPEG_BIN, ['-y', '-filter_complex', graph, '-frames:v', '6', path.join(dir, 'o_%02d.png')], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr?.slice(-600))
    const alpha = async (n: number, x: number): Promise<number> => {
      const { data, info } = await sharp(path.join(dir, `o_0${n}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
      return data[(32 * info.width + x) * info.channels + 3]!
    }
    assert.equal(await alpha(1, 10), 255, 'frame 0: window on the left')
    assert.equal(await alpha(1, 56), 0, 'frame 0: right side hidden')
    assert.equal(await alpha(6, 10), 0, 'last frame: left hidden')
    assert.equal(await alpha(6, 56), 255, 'last frame: window moved right')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
