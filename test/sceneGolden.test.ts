// SDR golden for the scene graph (HDR plan §7.3 / B2): captured from `sceneGraphRaw` as it was moved out of
// render.ts, before any HDR change. With HDR export off these strings must not change.
// Regenerate on purpose with UPDATE_GOLDEN=1.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import type { RenderSettings } from '../src/shared/types'
import { sceneGraph } from '../src/main/sceneGraph'
import { scenePlans } from './sceneFixture'

const GOLDEN = path.join(import.meta.dirname, 'golden', 'scene-graph.json')

function snapshot(): unknown {
  const out: Record<string, unknown> = {}
  const cases: [string, Partial<RenderSettings>, string[], number][] = [
    ['grid2', {}, ['2x1'], 2],
    ['grid4', {}, ['2x2'], 4],
    ['gutter', { gutter: 2 }, ['2x1'], 2],
    ['colour', { background: '#112233' }, ['2x1'], 2],
    ['single', {}, ['1x1'], 1]
  ]
  for (const [name, over, templates, panels] of cases) {
    const { project, plans, files } = scenePlans(over, templates, panels)
    out[name] = plans.slice(0, 2).map((p, i) => sceneGraph(p, files[i], project.render))
  }
  // a media background under the panels, a frame look, a see-through panel, a mirrored panel, a base offset and a label prefix
  const { project, plans, files } = scenePlans({}, ['2x1'], 2)
  const p0 = plans[0]
  out['mediaBackground'] = sceneGraph({ ...p0, bg: { file: 'C:/cache/bg.mp4' } }, files[0], project.render)
  out['frameLook'] = sceneGraph({ ...p0, scene: { ...p0.scene, frameLook: [{ name: 'sepia' }] } }, files[0], project.render)
  out['opacity'] = sceneGraph({ ...p0, timeline: { ...p0.timeline, lanes: p0.timeline.lanes.map((l, i) => (i === 0 ? { ...l, opacity: 0.5 } : l)) } }, files[0], project.render)
  const first = p0.timeline.lanes[0].panel
  out['mirror'] = sceneGraph({ ...p0, owner: new Map(p0.timeline.lanes.map((l) => [l.panel, first])) }, new Map([[first, files[0].get(first)!]]), project.render)
  out['prefixed'] = sceneGraph(plans[1], files[1], project.render, 3, 'B')
  return out
}

test('SDR output: the scene graphs match the golden', () => {
  const now = JSON.parse(JSON.stringify(snapshot()))
  if (process.env['UPDATE_GOLDEN'] === '1' || !existsSync(GOLDEN)) {
    writeFileSync(GOLDEN, JSON.stringify(now, null, 1) + '\n')
    return
  }
  assert.deepEqual(now, JSON.parse(readFileSync(GOLDEN, 'utf8')))
})
