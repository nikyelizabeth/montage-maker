// DAW-E3 bus/channel-layout negotiation (docs/spec/2026-11-05-plugin-host-design.md section 5, IMM-PLUG).
// Pure: no I/O, no Electron, no Node. Input: the track's layout (DAW-C1 channelLayout.ts) and the bus layouts the plugin
// reported at scan time (DAW-E2 scan.ts, channel count per bus). Output: a plan the service applies, or a refusal.
//
// Rules:
//  1. Offer the track's layout: a plugin layout whose main bus has the track's channel count is used as-is (no notice).
//  2. Else try the layouts the plugin accepts, closest first:
//     - "subset": the plugin's channels are a subset of the track's by speaker role (or index for discrete layouts). Those
//       channels are processed, the others pass through unprocessed. Most processed channels wins.
//     - "upmix": the plugin has more channels than the track. The track feeds it through the default routing (DAW-C1) and
//       the plugin output is folded back the same way. Only allowed when no plugin output channel is lost in the fold
//       (an LFE output into a track without LFE is a lost channel). Fewest extra channels wins.
//  3. Any adapted plan carries a notice for the user naming both layouts and the unprocessed channels.
//  4. Never silently drop channels: if no accepted layout can carry every channel, the insert is refused with a message.
// Codex decision (E3): unprocessed channels passing through dry count as "carried" (no channel is dropped); the notice
// names them. A user-chosen split (several instances) or a confirmed downmix is a later option, not automatic.

import {
  defaultRouting, discreteLayout, getStandardLayout, layoutChannelAt, layoutChannelCount,
  type Layout, type RoutingMatrix,
} from '../music/channelLayout'
import type { BusLayout, PluginCategory } from './scan'

/** Speaker layout assumed for a plugin bus of `count` channels (VST3 arrangements by channel count); discrete otherwise. */
const LAYOUT_BY_COUNT: Record<number, string> = { 1: 'mono', 2: '2.0', 6: '5.1', 8: '7.1', 12: '7.1.4', 14: '7.1.6', 16: '9.1.6', 20: '11.1.8' }

export function pluginBusLayout(count: number, discrete: boolean): Layout {
  const id = discrete ? undefined : LAYOUT_BY_COUNT[count]
  const std = id ? getStandardLayout(id) : undefined
  return std ?? discreteLayout(`${count}ch`, `${count} channels`, count)
}

export type BusMode = 'exact' | 'subset' | 'upmix'

export interface BusPlan {
  ok: true
  mode: BusMode
  /** Channels of the plugin's main bus(es) (input and output are equal for effects). */
  pluginChannels: number
  pluginLayout: Layout
  /** Track -> plugin input (effects only; instruments have no input bus). */
  input: RoutingMatrix | null
  /** Plugin output -> track. */
  output: RoutingMatrix
  /** Track channels the plugin does not process (effects: pass through dry; instruments: stay silent). */
  passThrough: number[]
  /** Index into the plugin's accepted layouts that was chosen. */
  layoutIndex: number
  /** Shown on the slot when the plan is adapted or an auxiliary bus is disabled; null when the track layout was used as-is. */
  notice: string | null
}

export interface BusRefusal { ok: false; reason: 'no-layouts' | 'no-lossless-layout'; message: string }

export type BusNegotiation = BusPlan | BusRefusal

interface Candidate { index: number; channels: number; aux: boolean }

function candidates(category: PluginCategory, layouts: BusLayout[]): Candidate[] {
  const out: Candidate[] = []
  layouts.forEach((l, index) => {
    const outCh = l.outputs[0] ?? 0
    if (outCh < 1) return
    if (category === 'effect') {
      if ((l.inputs[0] ?? 0) !== outCh) return // mono-in/stereo-out and similar are not offered automatically
    }
    const aux = l.inputs.length > 1 || l.outputs.length > 1
    out.push({ index, channels: outCh, aux })
  })
  return out
}

function channelName(layout: Layout, i: number): string {
  const c = layoutChannelAt(layout, i)
  return c.kind === 'speaker' ? c.role : `ch ${c.index + 1}`
}

/** A 1:1 map of every plugin channel onto a distinct track channel (exact or equivalent role, or same index), or null. */
function subsetMap(plugin: Layout, track: Layout): number[] | null {
  const r = defaultRouting(plugin, track)
  const n = layoutChannelCount(plugin)
  const map: number[] = new Array(n).fill(-1)
  const used = new Set<number>()
  for (const route of r.routes) {
    if (route.gain !== 1 || map[route.from] !== -1 || used.has(route.to)) return null
    map[route.from] = route.to
    used.add(route.to)
  }
  return map.every((t) => t >= 0) ? map : null
}

function routesFrom(map: number[], sourceCount: number, destCount: number, invert: boolean): RoutingMatrix {
  return {
    sourceCount, destCount,
    routes: map.map((t, p) => (invert ? { from: t, to: p, gain: 1 } : { from: p, to: t, gain: 1 })),
  }
}

/** Every source channel reaches at least one destination. */
function carriesAll(m: RoutingMatrix): boolean {
  const fed = new Set(m.routes.filter((r) => r.gain > 0).map((r) => r.from))
  for (let i = 0; i < m.sourceCount; i++) if (!fed.has(i)) return false
  return true
}

/** Every destination channel receives something. */
function feedsAll(m: RoutingMatrix): boolean {
  const got = new Set(m.routes.filter((r) => r.gain > 0).map((r) => r.to))
  for (let i = 0; i < m.destCount; i++) if (!got.has(i)) return false
  return true
}

/**
 * Picks how a plugin's main bus is connected to a track (effects) or feeds it (instruments).
 * `layouts` is the scan record's accepted list (scan.ts BusLayout), in the plugin's own preference order.
 */
export function negotiateBus(track: Layout, category: PluginCategory, layouts: BusLayout[], pluginName = 'This plugin'): BusNegotiation {
  const n = layoutChannelCount(track)
  const discrete = track.kind === 'discrete'
  const cands = candidates(category, layouts)
  if (cands.length === 0) {
    return { ok: false, reason: 'no-layouts', message: `${pluginName} reported no ${category === 'effect' ? 'matching input/output' : 'output'} layout, so it cannot be inserted.` }
  }
  const auxNote = (c: Candidate) => (c.aux ? ' Its sidechain/auxiliary buses are not connected.' : '')
  const effect = category === 'effect'

  // 1. the track's own layout (the scan only knows channel counts; the host offers the track's speaker arrangement with
  //    that count and reports back if the plugin refuses it at load time)
  const exact = cands.find((c) => c.channels === n)
  if (exact) {
    const map = Array.from({ length: n }, (_, i) => i)
    return {
      ok: true, mode: 'exact', pluginChannels: n, pluginLayout: track, layoutIndex: exact.index,
      input: effect ? routesFrom(map, n, n, true) : null, output: routesFrom(map, n, n, false), passThrough: [],
      notice: exact.aux ? `${pluginName} runs as ${track.name}.${auxNote(exact)}` : null,
    }
  }

  // 2a. subset: most processed channels first, then the plugin's own order
  let best: { c: Candidate; layout: Layout; map: number[] } | null = null
  for (const c of cands) {
    if (c.channels >= n) continue
    const pl = pluginBusLayout(c.channels, discrete)
    const map = subsetMap(pl, track)
    if (map && (!best || c.channels > best.c.channels)) best = { c, layout: pl, map }
  }
  if (best) {
    const used = new Set(best.map)
    const passThrough: number[] = []
    for (let i = 0; i < n; i++) if (!used.has(i)) passThrough.push(i)
    const rest = passThrough.map((i) => channelName(track, i)).join(', ')
    const what = effect ? `${rest} pass${passThrough.length === 1 ? 'es' : ''} through unprocessed` : `${rest} stay${passThrough.length === 1 ? 's' : ''} silent`
    return {
      ok: true, mode: 'subset', pluginChannels: best.c.channels, pluginLayout: best.layout, layoutIndex: best.c.index,
      input: effect ? routesFrom(best.map, n, best.c.channels, true) : null,
      output: routesFrom(best.map, best.c.channels, n, false),
      passThrough,
      notice: `${pluginName} runs as ${best.layout.name}, adapted from ${track.name}: ${what}.${auxNote(best.c)}`,
    }
  }

  // 2b. upmix: fewest extra channels first; every channel must survive both directions
  const ups = cands.filter((c) => c.channels > n).sort((a, b) => a.channels - b.channels)
  for (const c of ups) {
    const pl = pluginBusLayout(c.channels, discrete)
    const input = effect ? defaultRouting(track, pl) : null
    const output = defaultRouting(pl, track)
    if (input && !carriesAll(input)) continue
    if (!carriesAll(output) || !feedsAll(output)) continue
    return {
      ok: true, mode: 'upmix', pluginChannels: c.channels, pluginLayout: pl, layoutIndex: c.index, input, output, passThrough: [],
      notice: `${pluginName} runs as ${pl.name}, adapted from ${track.name}: its output is folded back to ${track.name} with the default mix rule.${auxNote(c)}`,
    }
  }

  const offered = [...new Set(cands.map((c) => pluginBusLayout(c.channels, discrete).name))].join(', ')
  return {
    ok: false, reason: 'no-lossless-layout',
    message: `${pluginName} accepts ${offered}, which cannot carry every channel of ${track.name} without dropping one. Not inserted: split the track or downmix it first.`,
  }
}
