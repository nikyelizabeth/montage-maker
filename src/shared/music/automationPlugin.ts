/**
 * Plugin automation lanes (DAW-E7b cp1). A `pluginParam` lane names a hosted plugin slot and the plugin's own stable parameter
 * id; a `pluginMix` lane names a slot's dry/wet. When the slot is gone, cannot be read, or its plugin is not installed, the
 * lane is KEPT in the project unchanged and simply not applied, with a notice in the lane (never deleted, never retargeted).
 * Pure: no UI, no IO.
 */
import { readChain, slotView, type PluginSlot } from '../plugins/pluginState'
import type { PluginDescription } from '../plugins/scan'
import { isPluginAutomationProp, type AutomationCurve } from './automation'
import type { MusicSection } from './model'

export const PLUGIN_LANE_NOTICE = {
  slotGone: 'The plugin slot of this lane was removed. The lane is kept but not played.',
  unreadable: 'The plugin slot of this lane could not be read. The lane is kept but not played.',
  missing: (name: string): string => `Missing plugin: ${name}. The lane is kept but not played; relink or install the plugin.`
} as const

export interface PluginLaneState {
  /** True when the engine may apply the lane. */
  applied: boolean
  /** Shown in the lane when not applied. */
  notice: string | null
  /** The slot, when it could be read. */
  slot: PluginSlot | null
}

function chainOf(s: MusicSection, target: string): unknown {
  if (target === 'master') return (s.master as Record<string, unknown>).pluginSlots
  return (s.tracks.find((t) => t.id === target) as Record<string, unknown> | undefined)?.pluginSlots
}

/**
 * Whether a plugin lane can be applied. `installed` = the scan cache's plugins; omit it when the scan is not known yet (then only
 * the slot itself is checked). Non-plugin lanes are always applied.
 */
export function pluginLaneState(s: MusicSection, c: AutomationCurve, installed?: readonly PluginDescription[]): PluginLaneState {
  if (!isPluginAutomationProp(c.prop)) return { applied: true, notice: null, slot: null }
  const chain = readChain(chainOf(s, c.target))
  if (chain.status !== 'ok') return { applied: false, notice: PLUGIN_LANE_NOTICE.unreadable, slot: null }
  const r = chain.slots.find((x) => (x.raw as { id?: unknown } | null)?.id === c.param?.slot)
  if (!r) return { applied: false, notice: PLUGIN_LANE_NOTICE.slotGone, slot: null }
  if (r.status !== 'ok') return { applied: false, notice: PLUGIN_LANE_NOTICE.unreadable, slot: null }
  if (installed && slotView(r, installed).engine !== 'host') return { applied: false, notice: PLUGIN_LANE_NOTICE.missing(r.slot.plugin.name), slot: r.slot }
  return { applied: true, notice: null, slot: r.slot }
}

/** Lane title: "<Plugin> · <parameter name or #id>" / "<Plugin> · Dry/wet"; the plugin name falls back to "Plugin". */
export function pluginLaneLabel(c: AutomationCurve, slot: PluginSlot | null, paramName?: string): string {
  const plugin = slot?.plugin.name || 'Plugin'
  if (c.prop === 'pluginMix') return `${plugin} · Dry/wet`
  return `${plugin} · ${paramName?.trim() || `Parameter ${c.param?.id ?? '?'}`}`
}
