/**
 * MIX-v3-routing-dock (Mixer V3.2 Top-30 item 16; boards MixerV3-ultrawide.png, MixerV3-inspector.png): pure model of the
 * Routing overview graph and the bus highlight. It only READS the project's real routes (track outputs, sends to returns,
 * folder membership); it never invents a route and never changes one.
 */
import { INSTRUMENT_HOST_TRACK_TYPES, MASTER_OUTPUT, OUTPUT_TARGET_TYPES, feedsReach } from '../../../../shared/music/model'

type T = { id: string; type: string; name: string; parent?: string | null; output?: { to?: unknown }; sends?: Array<{ to?: unknown; post?: unknown }> }

export interface RouteNode { id: string; name: string; kind: 'source' | 'bus' | 'aux' | 'master' }
export interface RouteEdge { from: string; to: string; kind: 'out' | 'send'; post: boolean }
export interface RoutingGraph { sources: RouteNode[]; buses: RouteNode[]; edges: RouteEdge[] }

/** Tracks that play audio into the graph (folders only organise; they have no output). */
const SOURCE_TYPES: readonly string[] = ['audio', ...INSTRUMENT_HOST_TRACK_TYPES]

/**
 * Sources (tracks), buses (groups + returns) and Master, with one edge per real output and one per real send.
 * An output that names a missing track and a send to a missing return draw nothing (honest: no guessed routes).
 */
export function routingGraph(tracks: readonly T[]): RoutingGraph {
  const byId = new Map(tracks.map((t) => [t.id, t]))
  const sources: RouteNode[] = []
  const buses: RouteNode[] = []
  const edges: RouteEdge[] = []
  for (const t of tracks) {
    const isBus = OUTPUT_TARGET_TYPES.includes(t.type)
    if (isBus) buses.push({ id: t.id, name: t.name, kind: t.type === 'aux' ? 'aux' : 'bus' })
    else if (SOURCE_TYPES.includes(t.type)) sources.push({ id: t.id, name: t.name, kind: 'source' })
    else continue
    const to = typeof t.output?.to === 'string' ? t.output.to : MASTER_OUTPUT
    if (to === MASTER_OUTPUT) edges.push({ from: t.id, to: MASTER_OUTPUT, kind: 'out', post: true })
    else if (to !== t.id && OUTPUT_TARGET_TYPES.includes(byId.get(to)?.type ?? '')) edges.push({ from: t.id, to, kind: 'out', post: true })
    for (const s of Array.isArray(t.sends) ? t.sends : []) {
      if (typeof s?.to !== 'string' || s.to === t.id || byId.get(s.to)?.type !== 'aux') continue
      edges.push({ from: t.id, to: s.to, kind: 'send', post: s.post === true })
    }
  }
  return { sources, buses, edges }
}

/** What can be highlighted: groups, returns and folders (board: "HIGHLIGHT · FOLDERS"). */
export interface HighlightTarget { id: string; name: string; kind: 'bus' | 'aux' | 'folder' }
export function highlightTargets(tracks: readonly T[]): HighlightTarget[] {
  return tracks
    .filter((t) => t.type === 'bus' || t.type === 'aux' || t.type === 'folder')
    .map((t) => ({ id: t.id, name: t.name, kind: t.type as HighlightTarget['kind'] }))
}

/**
 * The tracks that feed `target`: for a group or return every track whose signal reaches it (outputs and sends, also through
 * other buses); for a folder its member tracks (folder children, nested). Never includes the target itself. Unknown id = none.
 */
export function feedersOf(tracks: readonly T[], target: string | null): Set<string> {
  const out = new Set<string>()
  if (!target) return out
  const t = tracks.find((x) => x.id === target)
  if (!t) return out
  if (t.type === 'folder') {
    const byId = new Map(tracks.map((x) => [x.id, x]))
    for (const x of tracks) {
      const seen = new Set<string>()
      let p = x.parent ?? null
      while (p && !seen.has(p)) {
        if (p === target) { out.add(x.id); break }
        seen.add(p)
        p = byId.get(p)?.parent ?? null
      }
    }
    return out
  }
  if (!OUTPUT_TARGET_TYPES.includes(t.type)) return out
  const s = { tracks: tracks as ReadonlyArray<{ id: string; output?: { to?: unknown }; sends?: Array<{ to?: unknown }> }> }
  for (const x of tracks) if (x.id !== target && feedsReach(s, x.id, target)) out.add(x.id)
  return out
}

/**
 * MIX-v3-suite-gaps (Suite 537): how many tracks connect straight into group or return `busId` (its output or one of its sends
 * goes there). Null for any other track type, so only bus and return strips get a count. A track that both outputs and sends
 * to the bus counts once.
 */
export function directFeederCount(tracks: readonly T[], busId: string): number | null {
  const bus = tracks.find((x) => x.id === busId)
  if (!bus || (bus.type !== 'bus' && bus.type !== 'aux')) return null
  let n = 0
  for (const x of tracks) {
    if (x.id === busId) continue
    if (x.output?.to === busId || (x.sends ?? []).some((s) => s.to === busId)) n++
  }
  return n
}

/** Edges on a highlighted path: into the target, or between two of its feeders. */
export function edgeHighlighted(e: RouteEdge, target: string | null, feeders: ReadonlySet<string>): boolean {
  if (!target) return false
  return feeders.has(e.from) && (e.to === target || feeders.has(e.to))
}

export interface GraphLayout { width: number; height: number; row: number; pos: Map<string, { x: number; y: number }> }
/** Three columns (Tracks · Buses · Master) in SVG units; rows are `row` apart; Master sits in the middle. */
export function layoutGraph(g: RoutingGraph, opts: { width?: number; row?: number } = {}): GraphLayout {
  const width = opts.width ?? 320
  const row = opts.row ?? 18
  const rows = Math.max(1, g.sources.length, g.buses.length)
  const height = rows * row + row
  const pos = new Map<string, { x: number; y: number }>()
  const place = (list: RouteNode[], x: number): void => {
    const off = (rows - list.length) * row / 2
    list.forEach((n, i) => pos.set(n.id, { x, y: row + off + i * row }))
  }
  place(g.sources, width * 0.3)
  place(g.buses, width * 0.66)
  pos.set(MASTER_OUTPUT, { x: width * 0.88, y: row / 2 + rows * row / 2 })
  return { width, height, row, pos }
}
