import type { Layer } from '../montage/model'
import type { CompGraph, CompNode, MergeNode, PlaceNode, SourceNode } from './types'

/**
 * Layer view <-> node view. The graph is derived data, never a second truth: a stack of plain media overlays maps to a
 * canonical chain  base -> merge(layer1) -> merge(layer2) ... -> output  (each merge takes place(source) as foreground)
 * and back without loss. Anything outside the supported set is refused with a reason (the layer view stays authoritative
 * for it); a graph that is not the canonical chain is "node-only".
 */
export const BASE_ID = 'base'
export const OUTPUT_ID = 'out'
const srcId = (l: string): string => `src:${l}`
const placeId = (l: string): string => `place:${l}`
const mergeId = (l: string): string => `merge:${l}`

/** Why this layer cannot be a node (undefined = supported). */
export function unsupportedReason(l: Layer): string | undefined {
  if (!l.sourceId) return 'only media overlays map to nodes (shape, preset and adjustment layers stay in the layer view)'
  if (l.shape || l.preset) return 'shape/preset overlay'
  if (l.target !== 'frame' || l.scene || l.panel !== undefined || l.clip) return 'scoped to a scene, panel or clip'
  if (l.masks && l.masks.length > 0) return 'has masks'
  if (l.key) return 'has a luma key'
  if (l.end) return 'has an end behaviour'
  if (l.fadeIn || l.fadeOut) return 'has fades'
  if (l.link) return 'is linked'
  if (l.sound || l.gain) return 'carries sound settings'
  if (l.kf && Object.keys(l.kf).length > 0) return 'has keyframes'
  if (l.threeD) return 'has a 3D scene'
  return undefined
}

export interface LayersToGraph {
  graph: CompGraph | null
  /** Layers that block the mapping (graph is null when any). */
  unmapped: { id: string; reason: string }[]
}

export function graphFromLayers(layers: readonly Layer[]): LayersToGraph {
  const unmapped: { id: string; reason: string }[] = []
  const ids = new Set<string>()
  for (const l of layers) {
    const r = unsupportedReason(l) ?? (ids.has(l.id) || !l.id ? 'duplicate or empty layer id' : undefined)
    ids.add(l.id)
    if (r) unmapped.push({ id: l.id, reason: r })
  }
  if (unmapped.length > 0) return { graph: null, unmapped }
  const nodes: CompNode[] = [{ id: BASE_ID, kind: 'solid', color: '#000000', alpha: 0, inputs: [] }]
  let prev = BASE_ID
  layers.forEach((l, i) => {
    const src: SourceNode = { id: srcId(l.id), kind: 'source', sourceId: l.sourceId!, inputs: [] }
    if (l.in !== undefined) src.in = l.in
    const place: PlaceNode = {
      id: placeId(l.id),
      kind: 'place',
      name: l.name,
      x: l.x,
      y: l.y,
      w: l.w,
      h: l.h,
      start: l.start,
      duration: l.duration,
      inputs: [src.id]
    }
    if (l.rotation !== undefined) place.rotation = l.rotation
    if (l.opacity !== undefined) place.opacity = l.opacity
    if (l.locked) place.locked = true
    place.pos = { x: 240, y: i * 120 }
    const merge: MergeNode = { id: mergeId(l.id), kind: 'merge', inputs: [prev, place.id] }
    if (l.blend !== undefined) merge.blend = l.blend
    if (l.hidden) merge.disabled = true
    nodes.push(src, place, merge)
    prev = merge.id
  })
  nodes.push({ id: OUTPUT_ID, kind: 'output', inputs: [prev] })
  return { graph: { version: 1, nodes, output: OUTPUT_ID }, unmapped: [] }
}

export type LayersFromGraph = { ok: true; layers: Layer[] } | { ok: false; reason: string }

/** Reads the canonical chain back into layers. `ok: false` = the graph is node-only (show the badge). */
export function layersFromGraph(g: CompGraph): LayersFromGraph {
  const byId = new Map(g.nodes.map((n) => [n.id, n]))
  const out = byId.get(g.output)
  if (!out || out.kind !== 'output') return { ok: false, reason: 'no output node' }
  const base = byId.get(BASE_ID)
  if (!base || base.kind !== 'solid' || base.color !== '#000000' || (base.alpha ?? 1) !== 0 || base.disabled)
    return { ok: false, reason: 'graph has no transparent base' }
  const rev: Layer[] = []
  const seen = new Set<string>([g.output])
  let cur = byId.get(out.inputs[0])
  while (cur && cur.id !== BASE_ID) {
    if (seen.has(cur.id)) return { ok: false, reason: 'cycle' }
    seen.add(cur.id)
    if (cur.kind !== 'merge' || !cur.id.startsWith('merge:')) return { ok: false, reason: `${cur.id} is not a layer merge` }
    const lid = cur.id.slice('merge:'.length)
    const place = byId.get(cur.inputs[1])
    if (!place || place.kind !== 'place' || place.id !== placeId(lid)) return { ok: false, reason: `${cur.id}: foreground is not its layer box` }
    const src = byId.get(place.inputs[0])
    if (!src || src.kind !== 'source' || src.id !== srcId(lid)) return { ok: false, reason: `${place.id}: input is not its source` }
    if (place.disabled || src.disabled) return { ok: false, reason: `${place.id}: disabled inside a layer` }
    const l: Layer = {
      id: lid,
      name: place.name ?? lid,
      sourceId: src.sourceId,
      target: 'frame',
      start: place.start,
      duration: place.duration,
      x: place.x,
      y: place.y,
      w: place.w,
      h: place.h
    }
    if (cur.blend !== undefined) l.blend = cur.blend
    if (src.in !== undefined) l.in = src.in
    if (place.rotation !== undefined) l.rotation = place.rotation
    if (place.opacity !== undefined) l.opacity = place.opacity
    if (place.locked) l.locked = true
    if (cur.disabled) l.hidden = true
    rev.push(l)
    cur = byId.get(cur.inputs[0])
  }
  if (!cur) return { ok: false, reason: 'chain does not reach the base' }
  // Every node must belong to the chain, else it would be lost on the way back.
  const expected = 2 + rev.length * 3
  if (g.nodes.length !== expected) return { ok: false, reason: 'graph has nodes outside the layer chain' }
  return { ok: true, layers: rev.reverse() }
}

/** 'layers' when the graph is the canonical chain, else 'node-only' (UI shows the badge with `reason`). */
export function viewMode(g: CompGraph): { mode: 'layers' } | { mode: 'node-only'; reason: string } {
  const r = layersFromGraph(g)
  return r.ok ? { mode: 'layers' } : { mode: 'node-only', reason: r.reason }
}
