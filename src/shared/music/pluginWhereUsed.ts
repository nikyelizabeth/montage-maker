/**
 * Where a scanned plug-in is used in the current music section (Plug-in manager "where it is used").
 * Pure: scans track + master pluginSlots only — never invents other projects or disk paths.
 */
import { isObj } from './check'
import { readSlot, type PluginSlot } from '../plugins/pluginState'
import type { MusicSection } from './model'

export interface PluginUseSite {
  /** Track id or "@master". */
  chain: string
  /** Display name of the strip. */
  name: string
  slotId: string
  pluginUid: string
  pluginName: string
}

/**
 * Sites in `section` whose hosted slot matches `uid` (exact) or, when uid is empty, name+vendor.
 * Corrupt / unreadable slots are skipped.
 */
export function pluginWhereUsed(
  section: MusicSection,
  match: { uid: string; name?: string; vendor?: string }
): PluginUseSite[] {
  const out: PluginUseSite[] = []
  const uid = match.uid.trim()
  const name = (match.name ?? '').trim().toLowerCase()
  const vendor = (match.vendor ?? '').trim().toLowerCase()
  const hit = (slot: PluginSlot): boolean => {
    if (uid) return slot.plugin.uid === uid
    if (!name) return false
    return slot.plugin.name.toLowerCase() === name && (!vendor || slot.plugin.vendor.toLowerCase() === vendor)
  }
  const take = (chain: string, label: string, raw: unknown): void => {
    if (!Array.isArray(raw)) return
    for (const x of raw) {
      const r = readSlot(x)
      if (r.status !== 'ok') continue
      if (!hit(r.slot)) continue
      out.push({
        chain,
        name: label,
        slotId: r.slot.id,
        pluginUid: r.slot.plugin.uid,
        pluginName: r.slot.plugin.name
      })
    }
  }
  for (const t of section.tracks) {
    if (!isObj(t) || t.type === 'folder') continue
    take(t.id, t.name, t.pluginSlots)
  }
  take('@master', 'Master', section.master.pluginSlots)
  return out
}

/** Group where-used sites by strip name for a one-line summary (e.g. "Drum bus · Vox bus"). */
export function whereUsedSummary(sites: readonly PluginUseSite[]): string {
  if (!sites.length) return 'Not used in this project'
  const names = [...new Set(sites.map((s) => s.name))]
  if (names.length <= 3) return names.join(' · ')
  return `${names.slice(0, 2).join(' · ')} · +${names.length - 2} more`
}
