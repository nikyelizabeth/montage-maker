/**
 * MX-racksd2: control-plane mapping from a stored `track.rack` to the protocol-42 wire shapes. Pure; no I/O.
 *
 * Rack slot k = index of the layer's `deviceRef` in the track's `pluginSlots` (raw order, same list the Rack panel and
 * `compileRackSnapshot` use) = service plugin slot `-1 - k`. Only the first RACK_HOSTED_LIMIT run; the rest pass through.
 */
import { MAX_RACK_SLOTS, validWireRackSnapshot, type WireRack, type WireRackSnapshot } from '../audioProtocol'
import { RACK_HOSTED_LIMIT, compileRackSnapshot, foldRackMacros, readRack, type Rack } from './rack'

interface RackTrackLike { type?: unknown; pluginSlots?: unknown; rack?: unknown }

/** Ids of a track's plugin slots in list order (a layer's `deviceRef` must be one of these). */
export function rackSlotIds(track: { pluginSlots?: unknown }): string[] {
  const list = Array.isArray(track.pluginSlots) ? (track.pluginSlots as unknown[]) : []
  return list.flatMap((x) => (typeof x === 'object' && x !== null && typeof (x as { id?: unknown }).id === 'string' ? [(x as { id: string }).id] : []))
}

/** The readable rack of an instrument track, with the slot ids it was read against; null = no rack (or unreadable: bypassed). */
export function trackRack(track: RackTrackLike): { rack: Rack; slotIds: string[] } | null {
  if (track.type !== 'instrument' || track.rack === undefined) return null
  const slotIds = rackSlotIds(track)
  const rack = readRack(track.rack, slotIds)
  return rack ? { rack, slotIds } : null
}

/** Service plugin slot of rack slot `k`. */
export const rackServiceSlot = (k: number): number => -1 - k

/**
 * The `rack` of an instrumentPrepare / renderOffline track, or null (no rack, unreadable, or none of its plugins runs: the
 * track then plays as today). `running` = the rack slots k the service runs now; a layer whose slot is not running passes through.
 */
export function rackWire(track: RackTrackLike, running: ReadonlySet<number>): WireRack | null {
  const r = trackRack(track)
  if (!r || running.size === 0) return null
  const slots = Math.min(MAX_RACK_SLOTS, RACK_HOSTED_LIMIT, r.slotIds.length)
  if (slots < 1) return null
  const snap = compileRackSnapshot(r.rack, r.slotIds).snapshot
  const snapshot: WireRackSnapshot = { voiceCap: snap.voiceCap, policy: snap.policy, layers: snap.layers.map((l) => ({ ...l, passThrough: l.passThrough || !running.has(l.slot) })) }
  return validWireRackSnapshot(snapshot, slots) ? { slots, snapshot } : null
}

/**
 * MX-racksd3: one plugin-parameter set (the request SHAPE only). `slot` = service plugin slot (-1 - k), `id` = the plugin's own
 * parameter id, `value` normalised 0..1. NEEDS-NATIVE: the audio service has no immediate parameter-set request yet (only
 * automation lanes in the graph), so main does not send these; once the service adds one it sends exactly this list.
 */
export interface RackParamSend { track: string; slot: number; id: number; value: number }

/**
 * The parameter sends a macro edit needs: one per macro target whose folded value differs between `prev` (null = nothing sent
 * yet, all targets) and `next`, for layers whose plugin runs. Pure.
 */
export function rackParamSends(trackId: string, prev: RackTrackLike | null, next: RackTrackLike, running: ReadonlySet<number>): RackParamSend[] {
  const b = trackRack(next)
  if (!b) return []
  const a = prev ? trackRack(prev) : null
  const was = new Map<string, number>()
  if (a) for (const p of foldRackMacros(a.rack).params) was.set(`${p.layer}:${p.id}`, p.value)
  const out: RackParamSend[] = []
  for (const p of foldRackMacros(b.rack).params) {
    if (was.get(`${p.layer}:${p.id}`) === p.value) continue
    const layer = b.rack.layers.find((l) => l.id === p.layer)
    const k = layer ? b.slotIds.indexOf(layer.deviceRef) : -1
    if (k < 0 || k >= RACK_HOSTED_LIMIT || !running.has(k)) continue
    out.push({ track: trackId, slot: rackServiceSlot(k), id: p.id, value: p.value })
  }
  return out
}

/** The `rackSet` snapshot for a track (no re-prepare), or null when the track has no readable rack. Same fold as `rackWire`. */
export function rackSnapshotOf(track: RackTrackLike, running: ReadonlySet<number>): WireRackSnapshot | null {
  return rackWire(track, running)?.snapshot ?? null
}
