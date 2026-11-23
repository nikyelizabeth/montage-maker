import assert from 'node:assert/strict'
import { test } from 'node:test'
import { graphFromLayers, layersFromGraph } from '../src/shared/nodecomp'
import type { Layer } from '../src/shared/montage/model'
import { addMerge, addSolid, connectNodes, removeNode, setMergeBlend, setPlaceOpacity, toggleNode } from '../src/renderer/src/components/nodecomp/nodeEdit'

const layer = (id: string): Layer => ({ id, name: id, sourceId: `s-${id}`, target: 'frame', start: 0, duration: 5, x: 0, y: 0, w: 0.5, h: 0.5 }) as Layer
const base = () => {
  const g = graphFromLayers([layer('a'), layer('b')]).graph
  assert.ok(g)
  return g
}
const ok = <T extends object>(r: T | { error: string }): T => {
  assert.ok(!('error' in r), 'error' in r ? r.error : '')
  return r as T
}

test('disable a layer merge maps back to hidden', () => {
  const r = ok(toggleNode(base(), 'merge:a'))
  const back = layersFromGraph(r.graph)
  assert.ok(back.ok && back.layers[0].hidden === true)
  assert.ok(layersFromGraph(ok(toggleNode(r.graph, 'merge:a')).graph).ok)
})

test('opacity and blend edits stay layer-compatible', () => {
  let g = ok(setPlaceOpacity(base(), 'place:b', 0.4)).graph
  g = ok(setMergeBlend(g, 'merge:b', 'multiply')).graph
  const back = layersFromGraph(g)
  assert.ok(back.ok)
  if (back.ok) {
    assert.equal(back.layers[1].opacity, 0.4)
    assert.equal(back.layers[1].blend, 'multiply')
  }
})

test('loose nodes make the graph node-only; removing them restores layer mode', () => {
  const g = ok(addSolid(base())).graph
  assert.equal(layersFromGraph(g).ok, false)
  const id = g.nodes.find((n) => n.kind === 'solid' && n.id !== 'base')!.id
  assert.ok(layersFromGraph(ok(removeNode(g, id)).graph).ok)
})

test('output cannot be disabled or removed; cycles and self-feed are refused', () => {
  const g = base()
  assert.ok('error' in toggleNode(g, 'out'))
  assert.ok('error' in removeNode(g, 'out'))
  assert.ok('error' in removeNode(g, 'merge:a'), 'feeds another node')
  assert.ok('error' in connectNodes(g, 'merge:a', 0, 'merge:b'), 'cycle')
  assert.ok('error' in connectNodes(g, 'merge:a', 0, 'merge:a'))
  assert.ok('error' in connectNodes(g, 'merge:a', 5, 'base'))
})

test('add merge starts valid and can be rewired', () => {
  const g = ok(addMerge(base())).graph
  const m = g.nodes.find((n) => n.kind === 'merge' && !n.id.startsWith('merge:a') && !n.id.startsWith('merge:b'))!
  const s = ok(addSolid(g)).graph
  const solid = s.nodes.find((n) => n.kind === 'solid' && n.id !== 'base')!
  assert.ok(!('error' in connectNodes(s, m.id, 1, solid.id)))
})
