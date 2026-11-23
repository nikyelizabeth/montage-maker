import test from 'node:test'
import assert from 'node:assert/strict'
import {
  NodeCache,
  NodeCompError,
  evalGraph,
  graphFromLayers,
  layersFromGraph,
  validateGraph,
  viewMode,
  blendChannel,
  type CompGraph,
  type ResolvedSource
} from '../src/shared/nodecomp'
import type { Layer } from '../src/shared/montage/model'

function solidImg(w: number, h: number, r: number, g: number, b: number, a = 255, key = `k${r}${g}${b}${a}`): ResolvedSource {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r
    data[i + 1] = g
    data[i + 2] = b
    data[i + 3] = a
  }
  return { width: w, height: h, data, key }
}

const layer = (id: string, extra: Partial<Layer> = {}): Layer => ({
  id,
  name: `L ${id}`,
  sourceId: `m-${id}`,
  target: 'frame',
  start: 0,
  duration: 10,
  x: 0,
  y: 0,
  w: 1,
  h: 1,
  ...extra
})

const sources: Record<string, ResolvedSource> = {
  'm-a': solidImg(4, 4, 200, 0, 0),
  'm-b': solidImg(4, 4, 0, 0, 200)
}
const resolveSource = (id: string): ResolvedSource | null => sources[id] ?? null

test('layer stack maps to nodes and back losslessly', () => {
  const layers: Layer[] = [
    layer('a', { blend: 'screen', opacity: 0.5, rotation: 15, in: 2, locked: true }),
    layer('b', { hidden: true, x: 0.25, y: 0.25, w: 0.5, h: 0.5, start: 1, duration: 3 })
  ]
  const { graph, unmapped } = graphFromLayers(layers)
  assert.deepEqual(unmapped, [])
  assert.ok(graph)
  validateGraph(graph!)
  assert.deepEqual(viewMode(graph!), { mode: 'layers' })
  const back = layersFromGraph(graph!)
  assert.ok(back.ok)
  assert.deepEqual(JSON.parse(JSON.stringify(back.ok ? back.layers : null)), JSON.parse(JSON.stringify(layers)))
  assert.deepEqual(graphFromLayers([]).graph?.nodes.length, 2)
})

test('unsupported layers are refused with a reason; edited graph is node-only', () => {
  const r = graphFromLayers([layer('a'), layer('s', { sourceId: undefined, shape: { kind: 'rect' } as never }), layer('m', { fadeIn: 1 })])
  assert.equal(r.graph, null)
  assert.deepEqual(r.unmapped.map((u) => u.id), ['s', 'm'])
  const { graph } = graphFromLayers([layer('a')])
  const g: CompGraph = JSON.parse(JSON.stringify(graph))
  g.nodes.push({ id: 'extra', kind: 'solid', color: '#ffffff', inputs: [] })
  const v = viewMode(g)
  assert.equal(v.mode, 'node-only')
  // A merge reading something other than a layer box is node-only too.
  const g2: CompGraph = JSON.parse(JSON.stringify(graph))
  g2.nodes.find((n) => n.id === 'merge:a')!.inputs[1] = 'base'
  assert.equal(viewMode(g2).mode, 'node-only')
})

test('validation refuses cycles, bad arity, NaN, duplicates', () => {
  const base = graphFromLayers([layer('a')]).graph!
  const cyc: CompGraph = JSON.parse(JSON.stringify(base))
  cyc.nodes.find((n) => n.id === 'base')!.inputs = ['out']
  assert.throws(() => validateGraph(cyc), (e: unknown) => e instanceof NodeCompError)
  const nan: CompGraph = JSON.parse(JSON.stringify(base))
  ;(nan.nodes.find((n) => n.id === 'place:a') as { x: number }).x = NaN
  assert.throws(() => validateGraph(nan), /finite/)
  const dup: CompGraph = JSON.parse(JSON.stringify(base))
  dup.nodes.push({ ...dup.nodes[0] })
  assert.throws(() => validateGraph(dup), /duplicate/)
  const ar: CompGraph = JSON.parse(JSON.stringify(base))
  ar.nodes.find((n) => n.id === 'merge:a')!.inputs = ['base']
  assert.throws(() => validateGraph(ar), /input/)
})

test('evaluator matches an independent per-pixel reference (normal, multiply, opacity, window)', () => {
  const layers = [layer('a'), layer('b', { blend: 'multiply', opacity: 0.5, x: 0.5, y: 0, w: 0.5, h: 1 })]
  const g = graphFromLayers(layers).graph!
  const r = evalGraph(g, 1, { width: 4, height: 4, resolveSource })
  const px = (x: number, y: number): number[] => Array.from(r.data.slice((y * 4 + x) * 4, (y * 4 + x) * 4 + 4))
  assert.deepEqual(px(0, 0), [200, 0, 0, 255])
  // right half: multiply blue(0,0,200) at alpha .5 over red(200,0,0): result = 0.5*mult + 0.5*red per channel
  // mult = (0,0,0) -> r = 100, g = 0, b = 0.5*0 + 0.5*0 = 0 ; blue backdrop term: (1-as)*ab*Cb handled by formula
  assert.deepEqual(px(3, 3), [100, 0, 0, 255])
  // outside time window: only layer a
  const late = evalGraph(g, 20, { width: 4, height: 4, resolveSource })
  assert.deepEqual(Array.from(late.data.slice(0, 4)), [0, 0, 0, 0])
})

test('blend channel formulas hold at known points', () => {
  assert.equal(blendChannel('multiply', 0.5, 0.5), 0.25)
  assert.equal(blendChannel('screen', 0.5, 0.5), 0.75)
  assert.equal(blendChannel('add', 0.7, 0.7), 1)
  assert.equal(blendChannel('difference', 0.2, 0.9), 0.7)
  assert.equal(blendChannel('colorDodge', 0, 0.5), 0)
  assert.equal(blendChannel('colorBurn', 1, 0), 1)
  assert.equal(blendChannel('normal', 0.1, 0.9), 0.9)
})

test('disabled merge passes the background; hidden layer changes nothing', () => {
  const g = graphFromLayers([layer('a'), layer('b', { hidden: true })]).graph!
  const only = graphFromLayers([layer('a')]).graph!
  const a = evalGraph(g, 1, { width: 4, height: 4, resolveSource })
  const b = evalGraph(only, 1, { width: 4, height: 4, resolveSource })
  assert.deepEqual(Array.from(a.data), Array.from(b.data))
})

test('missing source is noted, never silent', () => {
  const g = graphFromLayers([layer('z')]).graph!
  const r = evalGraph(g, 1, { width: 2, height: 2, resolveSource })
  assert.ok(r.notes.some((n) => n.includes('m-z')))
  assert.equal(r.data[3], 0)
})

test('cache: second identical eval is all hits; a changed node only recomputes downstream', () => {
  const cache = new NodeCache()
  const g = graphFromLayers([layer('a'), layer('b', { x: 0.5, w: 0.5 })]).graph!
  const first = evalGraph(g, 1, { width: 4, height: 4, resolveSource, cache })
  assert.equal(first.cached, 0)
  const second = evalGraph(g, 1, { width: 4, height: 4, resolveSource, cache })
  assert.equal(second.computed, 0)
  assert.deepEqual(Array.from(second.data), Array.from(first.data))
  // change layer b's opacity: layer a's place+merge stay cached
  const g2: CompGraph = JSON.parse(JSON.stringify(g))
  ;(g2.nodes.find((n) => n.id === 'place:b') as { opacity?: number }).opacity = 0.3
  const third = evalGraph(g2, 1, { width: 4, height: 4, resolveSource, cache })
  assert.ok(third.cached >= 3, `cached ${third.cached}`)
  assert.equal(third.computed, 3) // place:b, merge:b, out
  // a changed source content key invalidates
  sources['m-a'] = solidImg(4, 4, 10, 10, 10)
  const fourth = evalGraph(g2, 1, { width: 4, height: 4, resolveSource, cache })
  sources['m-a'] = solidImg(4, 4, 200, 0, 0)
  assert.equal(fourth.computed, 4) // place:a, merge:a, merge:b, out; place:b stays cached
})

test('cache lock-clear zero-fills and empties; LRU stays within budget', () => {
  const cache = new NodeCache(100)
  const a = new Uint8ClampedArray(60).fill(7)
  const b = new Uint8ClampedArray(60).fill(9)
  cache.set('a', a)
  cache.set('b', b)
  assert.ok(cache.byteSize <= 100)
  assert.equal(cache.get('a'), undefined)
  assert.equal(a[0], 0) // evicted buffer wiped
  cache.clear()
  assert.equal(cache.size, 0)
  assert.equal(b[0], 0)
})

test('cancel throws and does not poison the cache', () => {
  const cache = new NodeCache()
  const g = graphFromLayers([layer('a')]).graph!
  let n = 0
  assert.throws(() => evalGraph(g, 1, { width: 2, height: 2, resolveSource, cache, cancelled: () => ++n > 2 }), /cancelled/)
  const ok = evalGraph(g, 1, { width: 2, height: 2, resolveSource, cache })
  assert.equal(ok.data[0], 200)
})

test('rotation 90 turns a wide box into a tall one', () => {
  const g = graphFromLayers([layer('a', { x: 0.25, y: 0.375, w: 0.5, h: 0.25, rotation: 90 })]).graph!
  const r = evalGraph(g, 1, { width: 8, height: 8, resolveSource })
  const alpha = (x: number, y: number): number => r.data[(y * 8 + x) * 4 + 3]
  assert.ok(alpha(3, 2) > 0 && alpha(4, 5) > 0) // tall: spans y 2..5 at x 3..4
  assert.equal(alpha(2, 4), 0) // a wide box would cover x 2
})
