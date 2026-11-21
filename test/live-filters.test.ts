import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  LIVE_FILTER_CATALOGUE,
  LIVE_FILTER_TOLERANCE,
  applyLiveFilterStack,
  backendAllowsLiveFilters,
  chartLutCube,
  cleanLiveFilterStack,
  cloneSceneSet,
  meanAbsDiffRgba,
  popLiveUndo,
  pushLiveUndo,
  resolveLiveFilterOp
} from '../src/shared/live/filters'
import {
  addSourceFilter,
  bypassSourceFilter,
  removeSourceFilter,
  reorderSourceFilter,
  resetSourceFilters,
  setSourceFilterParam
} from '../src/shared/live/sceneEdit'
import { cleanLiveSources, type LiveSceneSet } from '../src/shared/live/scene'
import { createLiveHandlers } from '../src/main/liveIpc'
import { CaptureController } from '../src/main/captureController'
import { CaptureStore } from '../src/main/captureStore'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

const base = (): LiveSceneSet => ({
  sources: [{ id: 'cam', kind: 'camera', label: 'Cam' }],
  scenes: [{ id: 's1', name: 'Main', layout: { id: 'single' }, sources: ['cam'] }]
})

function solid(w: number, h: number, r: number, g: number, b: number, a = 255): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const o = i * 4
    out[o] = r
    out[o + 1] = g
    out[o + 2] = b
    out[o + 3] = a
  }
  return out
}

/** Half green-screen, half subject (magenta). */
function greenScreenFixture(w: number, h: number): Uint8ClampedArray {
  const out = solid(w, h, 0, 255, 0, 255)
  for (let y = 0; y < h; y++) {
    for (let x = Math.floor(w / 2); x < w; x++) {
      const o = (y * w + x) * 4
      out[o] = 200
      out[o + 1] = 40
      out[o + 2] = 180
      out[o + 3] = 255
    }
  }
  return out
}

test('cp1 catalogue: crop/colour/LUT/chroma resolve live-safe; offline-only refused', () => {
  assert.equal(LIVE_FILTER_CATALOGUE.length, 4)
  for (const row of LIVE_FILTER_CATALOGUE) {
    const r = resolveLiveFilterOp(row.opId)
    assert.equal(r.ok, true, row.opId)
    if (r.ok) assert.notEqual(r.live, 'offline-only')
  }
  // No Live catalogue entry may be offline-only.
  assert.ok(LIVE_FILTER_CATALOGUE.every((c) => c.live !== 'offline-only'))
  assert.equal(resolveLiveFilterOp('not.a.real.op').ok, false)
})

test('edit helpers: add / bypass / reorder / reset / param', () => {
  let set = base()
  let r = addSourceFilter(set, 'cam', 'geometry.crop')
  assert.equal(r.error, null)
  set = r.set
  assert.equal(set.sources[0]!.filters!.length, 1)
  r = addSourceFilter(set, 'cam', 'key.chroma')
  assert.equal(r.error, null)
  set = r.set
  assert.equal(set.sources[0]!.filters!.length, 2)
  const a = set.sources[0]!.filters![0]!.id
  const b = set.sources[0]!.filters![1]!.id
  r = reorderSourceFilter(set, 'cam', 0, 1)
  assert.equal(r.error, null)
  set = r.set
  assert.deepEqual(
    set.sources[0]!.filters!.map((f) => f.id),
    [b, a]
  )
  r = bypassSourceFilter(set, 'cam', b, true)
  assert.equal(r.error, null)
  set = r.set
  assert.equal(set.sources[0]!.filters!.find((f) => f.id === b)!.bypass, true)
  r = setSourceFilterParam(set, 'cam', a, 'cropW', 0.5)
  assert.equal(r.error, null)
  set = r.set
  assert.equal(set.sources[0]!.filters!.find((f) => f.id === a)!.params.cropW, 0.5)
  r = removeSourceFilter(set, 'cam', b)
  assert.equal(r.error, null)
  set = r.set
  assert.equal(set.sources[0]!.filters!.length, 1)
  r = resetSourceFilters(set, 'cam')
  assert.equal(r.error, null)
  assert.equal(r.set.sources[0]!.filters, undefined)
})

test('goldens: crop / chroma / LUT / colour — preview === program within tolerance', () => {
  const w = 8
  const h = 8
  const cropStack = cleanLiveFilterStack([
    { id: 'f1', opId: 'geometry.crop', params: { cropX: 0.25, cropY: 0.25, cropW: 0.5, cropH: 0.5 } }
  ])
  const src = solid(w, h, 120, 130, 140)
  const preview = new Uint8ClampedArray(src)
  const program = new Uint8ClampedArray(src)
  const p = applyLiveFilterStack(preview, w, h, cropStack, { backend: 'preview-canvas' })
  const g = applyLiveFilterStack(program, w, h, cropStack, { backend: 'ffmpeg' })
  assert.equal(p.complete, true)
  assert.equal(g.complete, true)
  assert.ok(meanAbsDiffRgba(preview, program) <= LIVE_FILTER_TOLERANCE.meanAbsDiff)

  const chromaStack = cleanLiveFilterStack([
    {
      id: 'c1',
      opId: 'key.chroma',
      params: { keyR: 0, keyG: 1, keyB: 0, threshold: 0.2, softness: 0.05, spill: 0.2 }
    }
  ])
  const gs = greenScreenFixture(w, h)
  const prevC = new Uint8ClampedArray(gs)
  const progC = new Uint8ClampedArray(gs)
  applyLiveFilterStack(prevC, w, h, chromaStack, { backend: 'cpu' })
  applyLiveFilterStack(progC, w, h, chromaStack, { backend: 'cpu' })
  assert.ok(meanAbsDiffRgba(prevC, progC) <= LIVE_FILTER_TOLERANCE.meanAbsDiff)
  // Left half (green) keyed out; bottom-right (magenta subject) stays opaque.
  assert.ok(prevC[3]! < 20)
  assert.ok(prevC[((h - 1) * w + (w - 1)) * 4 + 3]! > 200)

  const lut = chartLutCube()
  const lutStack = cleanLiveFilterStack([{ id: 'l1', opId: 'colour.lut', params: { intensity: 1 } }])
  const chart = solid(w, h, 128, 128, 128)
  const prevL = new Uint8ClampedArray(chart)
  const progL = new Uint8ClampedArray(chart)
  applyLiveFilterStack(prevL, w, h, lutStack, { backend: 'cpu', lutCube: lut })
  applyLiveFilterStack(progL, w, h, lutStack, { backend: 'ffmpeg', lutCube: lut })
  assert.ok(meanAbsDiffRgba(prevL, progL) <= LIVE_FILTER_TOLERANCE.meanAbsDiff)
  assert.notEqual(prevL[0], 128) // warm chart shifts red

  const colourStack = cleanLiveFilterStack([
    { id: 'g1', opId: 'grade.adjust', params: { exposure: 0.5, saturation: 0.2 } }
  ])
  const col = solid(w, h, 100, 110, 120)
  const prevG = new Uint8ClampedArray(col)
  const progG = new Uint8ClampedArray(col)
  applyLiveFilterStack(prevG, w, h, colourStack, { backend: 'preview-canvas' })
  applyLiveFilterStack(progG, w, h, colourStack, { backend: 'ffmpeg' })
  assert.ok(meanAbsDiffRgba(prevG, progG) <= LIVE_FILTER_TOLERANCE.meanAbsDiff)
})

test('hardware loss: backend none leaves pixels unchanged and reports honestly', () => {
  assert.equal(backendAllowsLiveFilters('none').ok, false)
  const w = 4
  const h = 4
  const src = solid(w, h, 10, 20, 30)
  const copy = new Uint8ClampedArray(src)
  const stack = cleanLiveFilterStack([
    { id: 'f1', opId: 'geometry.crop', params: { cropX: 0, cropY: 0, cropW: 0.5, cropH: 0.5 } }
  ])
  const r = applyLiveFilterStack(src, w, h, stack, { backend: 'none' })
  assert.equal(r.complete, false)
  assert.match(r.skipped[0] ?? '', /No picture backend/)
  assert.deepEqual(src, copy)
})

test('LUT without cube is skipped without silent change', () => {
  const w = 4
  const h = 4
  const src = solid(w, h, 50, 60, 70)
  const copy = new Uint8ClampedArray(src)
  const stack = cleanLiveFilterStack([{ id: 'l1', opId: 'colour.lut', params: { intensity: 1 } }])
  const r = applyLiveFilterStack(src, w, h, stack, { backend: 'cpu' })
  assert.equal(r.complete, false)
  assert.match(r.skipped.join(' '), /no LUT/)
  assert.deepEqual(src, copy)
})

test('round-trip + undo identical', async () => {
  let set = base()
  set = addSourceFilter(set, 'cam', 'key.chroma').set
  set = setSourceFilterParam(set, 'cam', set.sources[0]!.filters![0]!.id, 'threshold', 0.4).set
  const snap = cloneSceneSet(set)
  let history: ReturnType<typeof pushLiveUndo> = []
  history = pushLiveUndo(history, snap)
  const edited = resetSourceFilters(set, 'cam').set
  assert.equal(edited.sources[0]!.filters, undefined)
  const undone = popLiveUndo(history)
  assert.ok(undone.restored)
  assert.deepEqual(undone.restored, snap)

  const controller = new CaptureController(
    new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-livefilt-')), () => ({ protected: false }))
  )
  let stored: unknown = null
  const h = createLiveHandlers({
    controller,
    enabled: () => true,
    load: async () => stored,
    save: async (s) => {
      stored = s
    }
  })
  assert.deepEqual(await h['live:scenes-save'](null, set, true), { ok: true })
  const loaded = (await h['live:scenes-load'](null)) as LiveSceneSet
  assert.deepEqual(loaded.sources[0]!.filters, set.sources[0]!.filters)
})

test('cleanLiveSources drops unknown / offline ops', () => {
  const dirty: LiveSceneSet = {
    sources: [
      {
        id: 'a',
        kind: 'camera',
        label: 'A',
        filters: [
          { id: 'ok', opId: 'geometry.crop', params: { cropX: 0, cropY: 0, cropW: 1, cropH: 1 } },
          { id: 'bad', opId: 'not.real' as 'geometry.crop', params: {} }
        ]
      }
    ],
    scenes: []
  }
  const cleaned = cleanLiveSources(dirty.sources)
  assert.equal(cleaned[0]!.filters!.length, 1)
  assert.equal(cleaned[0]!.filters![0]!.opId, 'geometry.crop')
})
