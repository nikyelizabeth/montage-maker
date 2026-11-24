import { BLEND_MODES, type BlendMode } from '../../../../shared/montage/blendOps'
import { validateGraph, type CompGraph, type CompNode } from '../../../../shared/nodecomp'

/** Pure edits of a node graph for the node view. Each returns a new graph, or `{ error }` (never a half-edited graph). */
export type EditResult = { graph: CompGraph } | { error: string }

const replace = (g: CompGraph, id: string, fn: (n: CompNode) => CompNode): EditResult => {
  const n = g.nodes.find((x) => x.id === id)
  if (!n) return { error: 'That node no longer exists.' }
  const next: CompGraph = { ...g, nodes: g.nodes.map((x) => (x.id === id ? fn(x) : x)) }
  try {
    validateGraph(next)
  } catch (e) {
    return { error: (e as Error).message }
  }
  return { graph: next }
}

/** Turn a node off/on (the output cannot be disabled). */
export function toggleNode(g: CompGraph, id: string): EditResult {
  if (id === g.output) return { error: 'The output node cannot be disabled.' }
  return replace(g, id, (n) => {
    const { disabled, ...rest } = n
    return (disabled ? rest : { ...rest, disabled: true }) as CompNode
  })
}

export function setPlaceOpacity(g: CompGraph, id: string, opacity: number): EditResult {
  return replace(g, id, (n) => (n.kind === 'place' ? { ...n, opacity: Math.min(1, Math.max(0, opacity)) } : n))
}

export function setMergeBlend(g: CompGraph, id: string, blend: BlendMode): EditResult {
  if (!BLEND_MODES.includes(blend)) return { error: `Unknown blend mode ${blend}.` }
  return replace(g, id, (n) => (n.kind === 'merge' ? { ...n, blend } : n))
}

/** Wire `fromId` into input `slot` of `id`; refused when it would make a cycle or the node has no such input. */
export function connectNodes(g: CompGraph, id: string, slot: number, fromId: string): EditResult {
  const to = g.nodes.find((n) => n.id === id)
  if (!to || !g.nodes.some((n) => n.id === fromId)) return { error: 'That node no longer exists.' }
  if (slot < 0 || slot >= to.inputs.length) return { error: `${to.name ?? to.id} has no input ${slot + 1}.` }
  if (fromId === id) return { error: 'A node cannot feed itself.' }
  if (fromId !== g.output && g.nodes.find((n) => n.id === fromId)?.kind === 'output') return { error: 'The output node has no output to connect.' }
  return replace(g, id, (n) => ({ ...n, inputs: n.inputs.map((x, i) => (i === slot ? fromId : x)) }) as CompNode)
}

let seq = 0
/** A free node id like `solid:1` (unique in `g`). */
export function freshId(g: CompGraph, prefix: string): string {
  const used = new Set(g.nodes.map((n) => n.id))
  let id: string
  do id = `${prefix}:${++seq}`
  while (used.has(id))
  return id
}

/** A loose solid-colour node (unconnected until the user wires it). */
export function addSolid(g: CompGraph, color = '#336699'): EditResult { // design-check-allow: default pixel colour of a new Solid node (project data, not UI styling)
  const id = freshId(g, 'solid')
  return { graph: { ...g, nodes: [...g.nodes, { id, kind: 'solid', color, inputs: [], name: 'Solid', pos: { x: 0, y: g.nodes.length * 40 } }] } }
}

/** A loose merge node: its inputs start on the output's source so the graph stays valid until rewired. */
export function addMerge(g: CompGraph): EditResult {
  const out = g.nodes.find((n) => n.id === g.output)
  const feed = out?.inputs[0]
  if (!feed) return { error: 'The output has no input to start from.' }
  const id = freshId(g, 'merge')
  return { graph: { ...g, nodes: [...g.nodes, { id, kind: 'merge', inputs: [feed, feed], name: 'Merge', pos: { x: 120, y: g.nodes.length * 40 } }] } }
}

/** Remove a node that nothing reads (and that is not the output). */
export function removeNode(g: CompGraph, id: string): EditResult {
  if (id === g.output) return { error: 'The output node cannot be removed.' }
  if (g.nodes.some((n) => n.inputs.includes(id))) return { error: 'Disconnect the nodes it feeds first.' }
  return { graph: { ...g, nodes: g.nodes.filter((n) => n.id !== id) } }
}

/** Simple left-to-right layout: depth from the sources; used when a node has no stored position. */
export function layout(g: CompGraph): Map<string, { x: number; y: number }> {
  const byId = new Map(g.nodes.map((n) => [n.id, n]))
  const depth = new Map<string, number>()
  const d = (id: string, guard = 0): number => {
    const known = depth.get(id)
    if (known !== undefined) return known
    const n = byId.get(id)
    if (!n || guard > 600) return 0
    const v = n.inputs.length ? 1 + Math.max(...n.inputs.map((i) => d(i, guard + 1))) : 0
    depth.set(id, v)
    return v
  }
  g.nodes.forEach((n) => d(n.id))
  const rows = new Map<number, number>()
  const out = new Map<string, { x: number; y: number }>()
  for (const n of g.nodes) {
    const col = depth.get(n.id) ?? 0
    const row = rows.get(col) ?? 0
    rows.set(col, row + 1)
    out.set(n.id, { x: col, y: row })
  }
  return out
}
