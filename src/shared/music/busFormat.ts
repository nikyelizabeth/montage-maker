/**
 * Bus formats and the bus format graph (ME-4). Pure data and arithmetic: no audio thread, no UI, no I/O.
 *
 * A bus format is one of six speaker layouts a mixer bus (track output, aux, group, master) can carry:
 *   mono (C) | 2.0 (L R) | lcr (L R C) | 5.1 (L R C LFE Ls Rs) | 7.1 (L R C LFE Lss Rss Lrs Rrs) | 7.1.4 (7.1 + Ltf Rtf Ltb Rtb).
 * Channel order is the order listed. Stereo is the default; a stereo project never pays for wide buses.
 *
 * Up/down-mix rules. When a bus feeds a bus of another format, the signal passes through a conversion matrix built from
 * `defaultRouting` (src/shared/music/channelLayout.ts), so there is exactly one rule set:
 *  1. Same role in both formats: gain 1.
 *  2. Surround roles stand in for each other on the same side (Ls / Lss / Lrs): gain 1 for the first source, √½ (-3 dB) for a
 *     second source folded into the same channel (7.1 -> 5.1: Lss -> Ls at 1, Lrs -> Ls at √½).
 *  3. Otherwise a fold: C -> L and R at √½; L / R -> C at √½ (to mono); side, rear and height channels -> their side's L / R at
 *     √½, or -> C at 0.5 (-6 dB) when the format has no L / R (mono).
 *  4. LFE is dropped when the destination has no LFE channel (no bass management is implied).
 *  5. Upmix never invents content: destination channels with no source stay silent (stereo -> 5.1 leaves C, LFE, Ls, Rs at
 *     zero; mono -> 5.1 feeds C only).
 * The coefficients are the usual -3 dB / -6 dB folds, not a certified broadcast downmix. Folds are not normalised: a downmix of
 * correlated full-scale channels can exceed 0 dBFS; `conversionPeakGain` gives the worst case so a caller can show headroom.
 *
 * Originals are never overwritten: a conversion produces new channel buffers and the source bus keeps its own format.
 *
 * The bus format graph (`resolveBusGraph`) checks a set of buses and the edges between them (who feeds whom): unique ids, known
 * formats, no self-feeds, no feedback loops. It returns a processing order (sources before destinations) and one conversion
 * matrix per edge. Everything read from a project file goes through `parseBusFormatId` / `resolveBusGraph`; both throw
 * `BusFormatError` on bad input.
 */

import { defaultRouting, getStandardLayout, type SpeakerLayout, type SpeakerRole } from './channelLayout'

export const BUS_FORMAT_IDS = ['mono', '2.0', 'lcr', '5.1', '7.1', '7.1.4'] as const
export type BusFormatId = typeof BUS_FORMAT_IDS[number]

export const DEFAULT_BUS_FORMAT: BusFormatId = '2.0'

/** Most buses one graph may hold (tracks + aux + groups + master). Bounds validation work on untrusted project data. */
export const MAX_BUS_NODES = 4096
/** Most edges one graph may hold (every bus feeding up to a few destinations). */
export const MAX_BUS_EDGES = 65536

export class BusFormatError extends Error {}

const FORMAT_SET: ReadonlySet<string> = new Set(BUS_FORMAT_IDS)

const LCR_ROLES: SpeakerRole[] = ['L', 'R', 'C']
const LCR: SpeakerLayout = { kind: 'speakers', id: 'lcr', name: 'LCR', channels: LCR_ROLES.map(role => ({ kind: 'speaker', role })) }

/** The speaker layout of a bus format (channel order as in the module comment). */
export function busFormatLayout(id: BusFormatId): SpeakerLayout {
  if (id === 'lcr') return LCR
  const l = getStandardLayout(id)
  if (!l) throw new BusFormatError(`bus format ${id} missing from the layout registry`)
  return l
}

export function busFormatChannelCount(id: BusFormatId): number {
  return busFormatLayout(id).channels.length
}

/** Display name: Mono, Stereo, LCR, 5.1, 7.1, 7.1.4. */
export function busFormatName(id: BusFormatId): string {
  return id === 'mono' ? 'Mono' : id === '2.0' ? 'Stereo' : busFormatLayout(id).name
}

/** Validates an untrusted bus format id (project file, IPC). */
export function parseBusFormatId(value: unknown): BusFormatId {
  if (typeof value !== 'string' || !FORMAT_SET.has(value)) throw new BusFormatError(`unknown bus format: ${String(value)}`)
  return value as BusFormatId
}

// ---------- conversion ----------

export type ConversionKind = 'identity' | 'downmix' | 'upmix'

/**
 * Dense conversion matrix. `gains[to * sourceCount + from]` is the linear gain (0..1 for every built-in rule) from source
 * channel `from` to destination channel `to`. Destination-major so one output channel is one contiguous row.
 */
export interface BusConversion {
  from: BusFormatId
  to: BusFormatId
  kind: ConversionKind
  sourceCount: number
  destCount: number
  gains: Float64Array
}

/** The conversion a bus of format `from` passes through when it feeds a bus of format `to` (rules in the module comment). */
export function busConversion(from: BusFormatId, to: BusFormatId): BusConversion {
  const src = busFormatLayout(from)
  const dst = busFormatLayout(to)
  const m = defaultRouting(src, dst)
  const gains = new Float64Array(m.sourceCount * m.destCount)
  for (const r of m.routes) gains[r.to * m.sourceCount + r.from] = r.gain
  const kind: ConversionKind = from === to ? 'identity' : m.destCount < m.sourceCount ? 'downmix' : 'upmix'
  return { from, to, kind, sourceCount: m.sourceCount, destCount: m.destCount, gains }
}

/** Gain from source channel `from` to destination channel `to` (0 when not routed). */
export function conversionGain(c: BusConversion, from: number, to: number): number {
  if (from < 0 || from >= c.sourceCount || to < 0 || to >= c.destCount) throw new BusFormatError(`channel pair ${from}>${to} out of range`)
  return c.gains[to * c.sourceCount + from]
}

/**
 * Worst-case linear peak gain of a conversion: the largest row sum of |gain| (every source at full scale, in phase).
 * 1 for identity and for upmixes; above 1 for most downmixes (5.1 -> stereo: 1 + √½ + √½ ≈ 2.41, +7.7 dB).
 */
export function conversionPeakGain(c: BusConversion): number {
  let worst = 0
  for (let to = 0; to < c.destCount; to++) {
    let sum = 0
    for (let from = 0; from < c.sourceCount; from++) sum += Math.abs(c.gains[to * c.sourceCount + from])
    if (sum > worst) worst = sum
  }
  return worst
}

/**
 * Applies a conversion to planar channel buffers (one array per source channel, equal lengths). Returns new destination
 * buffers; the source buffers are never written. Reference implementation for tests and offline paths, not the audio thread.
 */
export function applyBusConversion(c: BusConversion, source: ReadonlyArray<ArrayLike<number>>): Float32Array[] {
  if (source.length !== c.sourceCount) throw new BusFormatError(`expected ${c.sourceCount} source channels, got ${source.length}`)
  const n = source.length > 0 ? source[0].length : 0
  for (const ch of source) if (ch.length !== n) throw new BusFormatError('source channels differ in length')
  const out: Float32Array[] = []
  for (let to = 0; to < c.destCount; to++) {
    const row = new Float32Array(n)
    for (let from = 0; from < c.sourceCount; from++) {
      const g = c.gains[to * c.sourceCount + from]
      if (g === 0) continue
      const ch = source[from]
      for (let i = 0; i < n; i++) row[i] += g * ch[i]
    }
    out.push(row)
  }
  return out
}

// ---------- bus format graph ----------

export interface BusNode { id: string; format: BusFormatId }
/** `from` feeds `to` (a track output into a group, a send into an aux, a group into the master). */
export interface BusEdge { from: string; to: string }

export interface ResolvedBusEdge extends BusEdge { conversion: BusConversion }

export interface ResolvedBusGraph {
  /** Bus ids in processing order: every bus comes after all buses that feed it. Ties keep input order. */
  order: string[]
  edges: ResolvedBusEdge[]
  /** Sum of channel counts over all buses (buffer planning). */
  totalChannels: number
}

/**
 * Validates and resolves a bus format graph. Throws `BusFormatError` on: too many nodes/edges, empty or duplicate ids, unknown
 * formats, edges naming unknown buses, a bus feeding itself, a duplicate edge, or a feedback loop (the error names one bus on it).
 */
export function resolveBusGraph(nodes: ReadonlyArray<BusNode>, edges: ReadonlyArray<BusEdge>): ResolvedBusGraph {
  if (nodes.length > MAX_BUS_NODES) throw new BusFormatError(`too many buses (${nodes.length} > ${MAX_BUS_NODES})`)
  if (edges.length > MAX_BUS_EDGES) throw new BusFormatError(`too many bus connections (${edges.length} > ${MAX_BUS_EDGES})`)
  const format = new Map<string, BusFormatId>()
  const index = new Map<string, number>()
  nodes.forEach((n, i) => {
    if (typeof n.id !== 'string' || n.id.length === 0) throw new BusFormatError('bus id: expected a non-empty string')
    if (format.has(n.id)) throw new BusFormatError(`duplicate bus id ${n.id}`)
    format.set(n.id, parseBusFormatId(n.format))
    index.set(n.id, i)
  })
  const out: number[][] = nodes.map(() => [])
  const indeg = new Array<number>(nodes.length).fill(0)
  const seen = new Set<string>()
  const resolved: ResolvedBusEdge[] = []
  for (const e of edges) {
    const a = index.get(e.from)
    const b = index.get(e.to)
    if (a === undefined) throw new BusFormatError(`connection from unknown bus ${String(e.from)}`)
    if (b === undefined) throw new BusFormatError(`connection to unknown bus ${String(e.to)}`)
    if (a === b) throw new BusFormatError(`bus ${e.from} feeds itself`)
    const key = `${a}>${b}`
    if (seen.has(key)) throw new BusFormatError(`duplicate connection ${e.from} -> ${e.to}`)
    seen.add(key)
    out[a].push(b)
    indeg[b]++
    resolved.push({ from: e.from, to: e.to, conversion: busConversion(format.get(e.from)!, format.get(e.to)!) })
  }
  // Kahn's algorithm; the ready list is kept sorted by input index so the order is deterministic.
  const ready: number[] = []
  indeg.forEach((d, i) => { if (d === 0) ready.push(i) })
  const order: string[] = []
  while (ready.length > 0) {
    const i = ready.shift()!
    order.push(nodes[i].id)
    for (const j of out[i]) {
      if (--indeg[j] === 0) {
        let k = 0
        while (k < ready.length && ready[k] < j) k++
        ready.splice(k, 0, j)
      }
    }
  }
  if (order.length !== nodes.length) {
    const stuck = indeg.findIndex(d => d > 0)
    throw new BusFormatError(`feedback loop through bus ${nodes[stuck].id}`)
  }
  let totalChannels = 0
  for (const n of nodes) totalChannels += busFormatChannelCount(n.format)
  return { order, edges: resolved, totalChannels }
}
