import { BLEND_MODES } from '../montage/blendOps'
import { NODECOMP_LIMITS, NodeCompError, type CompGraph, type CompNode } from './types'

const ARITY: Record<CompNode['kind'], number> = { source: 0, solid: 0, place: 1, merge: 2, output: 1 }

function fin(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

function check(cond: boolean, msg: string): void {
  if (!cond) throw new NodeCompError(msg, 'invalid')
}

/** Refuses (never repairs) malformed graphs. Returns node ids in dependency order (inputs first), reachable from output. */
export function validateGraph(g: CompGraph): string[] {
  check(g && g.version === 1 && Array.isArray(g.nodes), 'not a node graph')
  if (g.nodes.length > NODECOMP_LIMITS.maxNodes) throw new NodeCompError('too many nodes', 'limit')
  const byId = new Map<string, CompNode>()
  for (const n of g.nodes) {
    check(typeof n.id === 'string' && n.id.length > 0, 'node without id')
    check(!byId.has(n.id), `duplicate node id ${n.id}`)
    check(n.kind in ARITY, `unknown node kind ${String(n.kind)}`)
    check(Array.isArray(n.inputs) && n.inputs.length === ARITY[n.kind], `${n.id}: ${n.kind} needs ${ARITY[n.kind]} input(s)`)
    byId.set(n.id, n)
    if (n.kind === 'place') {
      check([n.x, n.y, n.w, n.h, n.start, n.duration].every(fin), `${n.id}: box/time must be finite numbers`)
      check(n.w > 0 && n.h > 0 && n.duration >= 0, `${n.id}: box size/duration out of range`)
      check(n.rotation === undefined || fin(n.rotation), `${n.id}: rotation must be finite`)
      check(n.opacity === undefined || (fin(n.opacity) && n.opacity >= 0 && n.opacity <= 1), `${n.id}: opacity must be 0..1`)
    } else if (n.kind === 'merge') {
      check(n.blend === undefined || BLEND_MODES.includes(n.blend), `${n.id}: unknown blend ${String(n.blend)}`)
    } else if (n.kind === 'solid') {
      check(/^#[0-9a-fA-F]{6}$/.test(n.color), `${n.id}: colour must be #rrggbb`)
      check(n.alpha === undefined || (fin(n.alpha) && n.alpha >= 0 && n.alpha <= 1), `${n.id}: alpha must be 0..1`)
    } else if (n.kind === 'source') {
      check(typeof n.sourceId === 'string' && n.sourceId.length > 0, `${n.id}: source without sourceId`)
      check(n.in === undefined || (fin(n.in) && n.in >= 0), `${n.id}: in must be >= 0`)
    }
  }
  const out = byId.get(g.output)
  check(!!out && out.kind === 'output', 'output must name an output node')
  check(g.nodes.filter((n) => n.kind === 'output').length === 1, 'exactly one output node')
  const order: string[] = []
  const state = new Map<string, 1 | 2>()
  const visit = (id: string): void => {
    const s = state.get(id)
    if (s === 2) return
    if (s === 1) throw new NodeCompError(`cycle through ${id}`, 'cycle')
    const n = byId.get(id)
    check(!!n, `missing node ${id}`)
    state.set(id, 1)
    for (const i of n!.inputs) visit(i)
    state.set(id, 2)
    order.push(id)
  }
  visit(g.output)
  return order
}
