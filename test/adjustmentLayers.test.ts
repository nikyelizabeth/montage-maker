import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ADJUSTMENT_LAYER_FEATURE,
  adjustmentActive,
  adjustmentGradeOf,
  applyAdjustmentRgba8,
  arrangementUsesAdjustmentLayers,
  defaultAdjustmentLayer,
  isAdjustmentLayer,
  setAdjustmentGrade
} from '../src/shared/montage/adjustmentLayers'
import { generateArrangement } from '../src/shared/montage/generate'
import { deriveRequires, KNOWN_FEATURES } from '../src/shared/montage/migrate'
import { placeLayers, reorderLayer, updateLayers } from '../src/shared/montage/layers'
import type { Layer, Recipe } from '../src/shared/montage/model'
import { normalizePanels } from '../src/shared/project'
import { identityGrade, isIdentityGrade } from '../src/shared/colour/gradeSpec'
import { OPS } from '../src/shared/oplayer/defs'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const FPS = 30

const item = (id: string): MediaItem => ({
  id,
  path: `C:/ov/${id}.png`,
  name: id,
  kind: 'image',
  naturalDuration: null,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: []
})

function project(layers: Layer[]): Project {
  const media = Array.from({ length: 8 }, (_, i) => item(`m${i}`))
  const r: Recipe = {
    media,
    audio: [],
    render: { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: '1280x720', layout: 4, photoDuration: 2 },
    panels: normalizePanels([], 8),
    seed: 5
  }
  const a = generateArrangement(r)
  return { version: 4, ...r, arrangement: { ...a, layers }, layerMedia: [] } as Project
}

test('KNOWN_FEATURES includes adjustment-layers', () => {
  assert.ok(KNOWN_FEATURES.includes(ADJUSTMENT_LAYER_FEATURE))
})

test('isAdjustmentLayer / placeLayers accepts adjustment without media', () => {
  const layer = defaultAdjustmentLayer('L1', { target: 'frame', start: 0, duration: 5 })
  assert.equal(isAdjustmentLayer(layer), true)
  assert.ok(!isIdentityGrade(adjustmentGradeOf(layer)))
  const p = project([layer])
  const placed = placeLayers(p)
  assert.equal(placed.length, 1)
  assert.equal(placed[0]!.layer.id, 'L1')
  assert.equal(placed[0]!.f0, 0)
  assert.ok(placed[0]!.f1 > placed[0]!.f0, 'adjustment occupies a non-empty frame range')
})

test('hidden adjustment is skipped; reorder moves it', () => {
  const a1 = defaultAdjustmentLayer('L1', { target: 'frame', start: 0, duration: 4 })
  const a2 = defaultAdjustmentLayer('L2', { target: 'frame', start: 0, duration: 4 })
  a2.grade = undefined
  const hidden = updateLayers([a1, a2], 'L1', { hidden: true })
  assert.equal(placeLayers(project(hidden)).length, 1)
  const reordered = reorderLayer(hidden, 'L2', 'bottom')
  assert.equal(reordered[0]!.id, 'L2')
})

test('old projects without adjustment stay unchanged (no requires stamp)', () => {
  const p = project([])
  assert.equal(arrangementUsesAdjustmentLayers(p.arrangement), false)
  const req = deriveRequires(p)
  assert.ok(!req.includes(ADJUSTMENT_LAYER_FEATURE))
})

test('deriveRequires stamps adjustment-layers when present', () => {
  const layer = defaultAdjustmentLayer('L1', { target: 'frame', start: 0, duration: 2 })
  const p = project([layer])
  assert.equal(arrangementUsesAdjustmentLayers(p.arrangement), true)
  const req = deriveRequires(p)
  assert.ok(req.includes(ADJUSTMENT_LAYER_FEATURE))
})

test('applyAdjustmentRgba8 brightens with positive exposure', () => {
  const w = 4
  const h = 4
  const under = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    under[i * 4] = 40
    under[i * 4 + 1] = 40
    under[i * 4 + 2] = 40
    under[i * 4 + 3] = 255
  }
  const grade = adjustmentGradeOf(defaultAdjustmentLayer('L1', { target: 'frame', start: 0, duration: 1 }))
  const out = applyAdjustmentRgba8(under, w, h, grade, 1, null, new Uint8ClampedArray(under.length))
  assert.ok(out[0]! > under[0]!, 'exposure 0.4 should raise luma')
  const same = applyAdjustmentRgba8(under, w, h, grade, 0, null, new Uint8ClampedArray(under.length))
  assert.deepEqual([...same.slice(0, 4)], [...under.slice(0, 4)])
})

test('applyAdjustmentRgba8 respects mask coverage (outside mask stays under)', () => {
  const w = 10
  const h = 10
  const under = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    under[i * 4] = 50
    under[i * 4 + 1] = 50
    under[i * 4 + 2] = 50
    under[i * 4 + 3] = 255
  }
  const grade = adjustmentGradeOf(defaultAdjustmentLayer('L1', { target: 'frame', start: 0, duration: 1 }))
  const masks = [{ id: 'm1', shape: 'rect' as const, x: 0, y: 0, w: 0.5, h: 1, opacity: 1 }]
  const out = applyAdjustmentRgba8(under, w, h, grade, 1, masks, new Uint8ClampedArray(under.length))
  assert.ok(out[0]! > 50)
  const right = 9 * 4
  assert.equal(out[right]!, 50)
})

test('setAdjustmentGrade clears identity; LOOK linked grade via updateLayers', () => {
  const layer = defaultAdjustmentLayer('L1', { target: 'frame', start: 0, duration: 1 })
  setAdjustmentGrade(layer, null)
  assert.equal(layer.grade, undefined)
  assert.equal(adjustmentActive({ ...layer, opacity: 1, masks: undefined }), false)
  setAdjustmentGrade(layer, { ...identityGrade().adjustments, exposure: 1 })
  assert.ok(layer.grade)
  const linked = updateLayers(
    [
      { ...layer, link: 'g1' },
      { ...defaultAdjustmentLayer('L2', { target: 'frame', start: 1, duration: 1 }), link: 'g1', grade: undefined }
    ],
    'L1',
    { grade: layer.grade }
  )
  assert.deepEqual(linked[1]!.grade, layer.grade)
})

test('overlapping adjustments both place in stack order', () => {
  const low = defaultAdjustmentLayer('L1', { target: 'frame', start: 0, duration: 5 })
  const high = defaultAdjustmentLayer('L2', { target: 'frame', start: 0, duration: 5 })
  high.grade = {
    ...adjustmentGradeOf(high),
    adjustments: { ...adjustmentGradeOf(high).adjustments, exposure: -0.5 }
  }
  const placed = placeLayers(project([low, high]))
  assert.equal(placed.map((p) => p.layer.id).join(','), 'L1,L2')
})

test('oplayer layer.addAdjustment and layer.setGrade exist', () => {
  assert.ok(OPS.some((o) => o.name === 'layer.addAdjustment'))
  assert.ok(OPS.some((o) => o.name === 'layer.setGrade'))
})
