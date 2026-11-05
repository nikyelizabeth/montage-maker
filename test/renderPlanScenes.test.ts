import assert from 'node:assert/strict'
import { test } from 'node:test'
import { planFromScenes } from '../src/main/renderPlan'
import { DEFAULT_RENDER_SETTINGS, type Project } from '../src/shared/types'
import { planOperations } from '../src/shared/vor/plan'

// render.ts needs Electron-side modules that the test loader cannot strip, so planScene itself is
// exercised by the in-app export checks; here the adapter reads ScenePlan-shaped data.
const look = { cw: 960, ch: 540, fit: 'cover', focusX: 0.5, focusY: 0.5, letterbox: 'color', background: '#000000' }
const seg = (key: string, over: Record<string, unknown> = {}, clip: Record<string, unknown> = {}) => ({
  key, file: `${key}.mp4`, clip: { item: null, start: 0, duration: 1, hold: 0, filter: 'none', ...clip }, clipFrames: 30, play: 30, look, frames: 30, skip: 0, lead: 0, ...over
})
const project = { render: { ...DEFAULT_RENDER_SETTINGS, resolution: '1920x1080', fps: 30 } } as unknown as Project

test('the adapter lists looks, crop, keyframed transform/opacity, transitions and panel opacity per stage', () => {
  const a = seg('a', {}, { look: [{ name: 'sepia', strength: 0.5 }], crop: { x: 0, y: 0, w: 0.5, h: 0.5 }, kf: { x: [{}], opacity: [{}] } })
  const b = seg('b', {}, { filter: 'invert' })
  const j = seg('j', { join: { a, b, j: { index: 1, at: 0, before: 5, after: 5, kind: 'dissolve', color: '#000000' } } })
  const scene = { index: 0, frames: 90, lanes: [{ scene: 0, lane: { opacity: 0.5 }, segments: [a, j, b, a], frames: 90 }], pbg: new Map() }
  const plan = planFromScenes(project, [scene as never])
  const ids = plan.stages.map((s) => s.id)
  assert.deepEqual(ids, ['a', 'j', 'b', 'scene:0']) // the repeated segment appears once
  assert.deepEqual(plan.stages[0].ops.map((o) => o.id), ['geometry.crop', 'look.sepia', 'transform.affine', 'composite.opacity'])
  assert.equal(plan.stages[1].kind, 'transition')
  assert.deepEqual(plan.stages[1].ops.map((o) => o.id), ['transition.dissolve'])
  assert.deepEqual(plan.stages[2].ops.map((o) => o.id), ['look.invert'])
  assert.deepEqual(plan.stages[3].ops.map((o) => o.id), ['composite.opacity'])
  assert.ok(planOperations(plan).includes('look.sepia'))
  assert.ok(plan.stages.every((s) => s.unregistered.length === 0 && s.output.bitDepth === 8))
  assert.deepEqual(plan.canvas, { width: 1920, height: 1080 })
  assert.deepEqual(plan.rate, { num: 30, den: 1 })
})
