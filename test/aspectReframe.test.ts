import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  arrangementUsesAspectReframe,
  aspectForVariantKind,
  ASPECT_REFRAME_FEATURE,
  clampFocus,
  cloneAspectFocus,
  coverCrop,
  focusFor,
  isCentreFocus,
  previewViewSize,
  projectForReframe,
  reframeOutputSize,
  setClipAspectFocus
} from '../src/shared/montage/aspectReframe'
import { deriveRequires, KNOWN_FEATURES } from '../src/shared/montage/migrate'
import type { Arrangement, ClipInstance } from '../src/shared/montage/model'
import type { Project } from '../src/shared/types'

const clip = (partial: Partial<ClipInstance> = {}): ClipInstance =>
  ({
    id: 'c1',
    sourceId: 'm1',
    start: 0,
    duration: 2,
    hold: 0,
    filter: 'none',
    ...partial
  }) as ClipInstance

const arrangement = (clips: ClipInstance[]): Arrangement =>
  ({
    scenes: [{ id: 's0', panels: [{ id: 'p0', clips }] }],
    layers: [],
    texts: [],
    music: []
  }) as unknown as Arrangement

test('coverCrop: landscape to 9:16 crops left/right around focus', () => {
  const c = coverCrop(1920, 1080, 608, 1080, 0.5, 0.5)
  assert.ok(Math.abs(c.w - 608 / 1920) < 1e-6)
  assert.equal(c.h, 1)
  assert.ok(Math.abs(c.x - (1 - c.w) * 0.5) < 1e-6)
  assert.equal(c.y, 0)
  const left = coverCrop(1920, 1080, 608, 1080, 0, 0.5)
  assert.equal(left.x, 0)
  const right = coverCrop(1920, 1080, 608, 1080, 1, 0.5)
  assert.ok(Math.abs(right.x - (1 - right.w)) < 1e-6)
})

test('coverCrop: landscape to 1:1 crops left/right; portrait crops top/bottom', () => {
  const sq = coverCrop(1920, 1080, 1080, 1080, 0.5, 0.5)
  assert.equal(sq.h, 1)
  assert.ok(Math.abs(sq.w - 1080 / 1920) < 1e-6)
  const tall = coverCrop(1080, 1920, 1080, 1080, 0.5, 0.25)
  assert.equal(tall.w, 1)
  assert.ok(Math.abs(tall.h - 1080 / 1920) < 1e-6)
  assert.ok(Math.abs(tall.y - (1 - tall.h) * 0.25) < 1e-6)
})

test('reframeOutputSize matches Also-make vertical / square sizes', () => {
  assert.deepEqual(reframeOutputSize(1920, 1080, '9:16'), { width: 608, height: 1080 })
  assert.deepEqual(reframeOutputSize(1920, 1080, '1:1'), { width: 1080, height: 1080 })
  assert.deepEqual(reframeOutputSize(1080, 1920, '9:16'), { width: 1080, height: 1920 })
})

test('focusFor: override → panel → centre; setClipAspectFocus omits centre', () => {
  assert.deepEqual(focusFor(null, '9:16'), { x: 0.5, y: 0.5 })
  assert.deepEqual(focusFor(clip(), '9:16', { focusX: 0.2, focusY: 0.8 }), { x: 0.2, y: 0.8 })
  const c = clip()
  setClipAspectFocus(c, '9:16', { x: 0.1, y: 0.9 })
  assert.deepEqual(c.aspectFocus, { '9:16': { x: 0.1, y: 0.9 } })
  assert.deepEqual(focusFor(c, '9:16', { focusX: 0.2, focusY: 0.8 }), { x: 0.1, y: 0.9 })
  setClipAspectFocus(c, '9:16', { x: 0.5, y: 0.5 })
  assert.equal(c.aspectFocus, undefined)
  assert.ok(isCentreFocus(clampFocus({ x: 0.5, y: 0.5 })))
})

test('cloneAspectFocus copies; deriveRequires stamps aspect-reframe', () => {
  assert.ok(KNOWN_FEATURES.includes(ASPECT_REFRAME_FEATURE))
  const a = arrangement([clip({ aspectFocus: { '1:1': { x: 0.3, y: 0.7 } } })])
  assert.equal(arrangementUsesAspectReframe(a), true)
  const req = deriveRequires({ arrangement: a })
  assert.ok(req.includes(ASPECT_REFRAME_FEATURE))
  assert.equal(arrangementUsesAspectReframe(arrangement([clip()])), false)
  const src = { '9:16': { x: 0.2, y: 0.4 } }
  const cloned = cloneAspectFocus(src)!
  cloned['9:16']!.x = 0.9
  assert.equal(src['9:16'].x, 0.2)
  assert.deepEqual(cloneAspectFocus({ '9:16': { x: 0.2, y: 0.4 } }), { '9:16': { x: 0.2, y: 0.4 } })
})

test('aspectForVariantKind / projectForReframe / previewViewSize (view-only)', () => {
  assert.equal(aspectForVariantKind('vertical'), '9:16')
  assert.equal(aspectForVariantKind('square'), '1:1')
  assert.equal(aspectForVariantKind('scale'), null)
  const project = {
    render: { resolution: '1920x1080' }
  } as unknown as Project
  const vertical = projectForReframe(project, '9:16')
  assert.equal(vertical.render.resolution, '608x1080')
  assert.equal(project.render.resolution, '1920x1080')
  const square = projectForReframe(project, '1:1')
  assert.equal(square.render.resolution, '1080x1080')
  assert.deepEqual(previewViewSize(project, '16:9'), { width: 1920, height: 1080 })
  assert.deepEqual(previewViewSize(project, '9:16'), { width: 608, height: 1080 })
  assert.deepEqual(previewViewSize(project, '1:1'), { width: 1080, height: 1080 })
})

test('focusFor chain used by reframe compose: override wins over panel', () => {
  const left = coverCrop(1920, 1080, 608, 1080, 0, 0.5)
  const centre = coverCrop(1920, 1080, 608, 1080, 0.5, 0.5)
  assert.ok(left.x < centre.x)
  const c = clip({ aspectFocus: { '9:16': { x: 0, y: 0.5 } } })
  assert.deepEqual(focusFor(c, '9:16', { focusX: 0.8, focusY: 0.2 }), { x: 0, y: 0.5 })
})
