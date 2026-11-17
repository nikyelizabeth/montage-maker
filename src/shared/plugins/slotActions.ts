/**
 * DAW-E4a2: the per-slot actions of the Plugins dialog and their `setPluginSlots` payloads (pure). Each action changes ONE
 * slot of a chain; every other entry (corrupt / newer ones included) is carried over unchanged, so the model's
 * `chainEditProblem` accepts the list. The commands "Relink plugin...", "Save plugin preset...", "Load plugin preset...",
 * "Apply saved plugin settings" and "Discard old plugin settings" (Ctrl K labels) run these through the registry (Ctrl K) and the slot's menu.
 */
import type { PluginDescription, PluginRow } from './scan'
import { discardPrevious, readChain, relinkCandidates, relinkSlot, setApplyAnyway, slotView, withState, type PluginSlot, type PluginStateBlob, type SlotView } from './pluginState'

export type SlotAction = 'relink' | 'savePreset' | 'loadPreset' | 'applySaved' | 'discardOld'

export const SLOT_ACTIONS: readonly SlotAction[] = ['relink', 'savePreset', 'loadPreset', 'applySaved', 'discardOld']

/** Command id of each action (src/shared/commands.ts). */
export const SLOT_ACTION_COMMAND: Record<SlotAction, string> = {
  relink: 'music.pluginRelink',
  savePreset: 'music.pluginSavePreset',
  loadPreset: 'music.pluginLoadPreset',
  applySaved: 'music.pluginApplySaved',
  discardOld: 'music.pluginDiscardOld',
}

export const SLOT_ACTION_LABEL: Record<SlotAction, string> = {
  relink: 'Relink plugin...',
  savePreset: 'Save plugin preset...',
  loadPreset: 'Load plugin preset...',
  // in a slot row / slot menu the plugin is named next to it; the Ctrl K labels (commands.ts) say "plugin" (UIREVIEW-DAW-E4a L3)
  applySaved: 'Apply saved settings',
  discardOld: 'Discard old settings',
}

/**
 * UIREVIEW-DAW-E4a M1: title of a slot's Relink / Save preset / Load preset panel. When the chain holds the same plugin
 * more than once, the slot's position in the list (1-based) names WHICH one ("Load preset into X (slot 3)").
 */
export function slotPanelTitle(action: 'relink' | 'savePreset' | 'loadPreset', raw: unknown, slotId: string): string {
  const list = Array.isArray(raw) ? raw : []
  const at = list.findIndex((x) => (x as PluginSlot | null)?.id === slotId)
  const s = at >= 0 ? (list[at] as PluginSlot) : null
  const name = typeof s?.plugin?.name === 'string' ? s.plugin.name : 'plugin'
  const twins = list.filter((x) => (x as PluginSlot | null)?.plugin?.name === name).length
  const who = twins > 1 ? `${name} (slot ${at + 1})` : name
  return action === 'relink' ? `Relink ${who}` : action === 'savePreset' ? `Save preset of ${who}` : `Load preset into ${who}`
}

/** UIREVIEW-DAW-E4a M2: heading line of a slot that cannot be read (kept unchanged, not editable). */
export function unreadableSlotHeading(status: 'corrupt' | 'newer'): string {
  return status === 'newer' ? 'Plugin slot from a newer version' : 'Damaged plugin slot'
}

/**
 * The actions a slot offers. Missing: relink. Version-differs: apply saved settings. A `previous` (left by a relink):
 * discard old settings. A running plugin: load a preset; save one only when the slot has settings. Corrupt / newer: none
 * (kept unchanged, never edited).
 */
export function slotActions(slot: PluginSlot | null, view: SlotView): SlotAction[] {
  if (!slot || view.status === 'corrupt' || view.status === 'newer') return []
  const out: SlotAction[] = []
  if (view.status === 'missing') out.push('relink')
  if (view.status === 'version-differs') out.push('applySaved')
  if (view.engine === 'host') {
    if (slot.state) out.push('savePreset')
    out.push('loadPreset')
  }
  if (slot.previous) out.push('discardOld')
  return out
}

export interface SlotNotice { kind: 'status' | 'settings' | 'previous'; text: string; action: SlotAction | null }

/**
 * What a slot row shows about its saved settings: the load status (missing -> Relink, version-differs -> Apply saved
 * settings), main's runtime settings notice (could not be restored / could not be saved), and a kept `previous`
 * (-> Discard old settings). Corrupt / newer slots show their own notice elsewhere (they are not readable slots).
 */
export function slotNotices(slot: PluginSlot, view: SlotView, settings: string | null): SlotNotice[] {
  const out: SlotNotice[] = []
  if (view.notice && (view.status === 'missing' || view.status === 'version-differs'))
    out.push({ kind: 'status', text: view.notice, action: view.status === 'missing' ? 'relink' : 'applySaved' })
  if (settings) out.push({ kind: 'settings', text: settings, action: null })
  if (slot.previous) out.push({ kind: 'previous', text: `Keeps the settings of ${slot.previous.plugin.name} from before the relink.`, action: 'discardOld' })
  return out
}

/** Readable slots of a chain with their view (corrupt / newer entries left out). */
export function chainSlots(raw: unknown, installed: readonly PluginDescription[]): { slot: PluginSlot; view: SlotView }[] {
  const c = readChain(raw)
  if (c.status !== 'ok') return []
  return c.slots.flatMap((r) => (r.status === 'ok' ? [{ slot: r.slot, view: slotView(r, installed) }] : []))
}

/** The slot a command acts on: `prefer` when it offers the action, else the first slot of the chain that does. */
export function slotForAction(action: SlotAction, raw: unknown, installed: readonly PluginDescription[], prefer?: string | null): PluginSlot | null {
  const all = chainSlots(raw, installed).filter((x) => slotActions(x.slot, x.view).includes(action))
  return (prefer ? all.find((x) => x.slot.id === prefer) : undefined)?.slot ?? all[0]?.slot ?? null
}

/** The chain with slot `id` replaced by `fn(slot)`; null when the chain is not editable or has no such readable slot. */
function replaceSlot(raw: unknown, id: string, fn: (s: PluginSlot) => PluginSlot): unknown[] | null {
  const c = readChain(raw)
  if (c.status !== 'ok' || !Array.isArray(raw)) return null
  let hit = false
  const next = raw.map((x, i) => {
    const r = c.slots[i]
    if (!r || r.status !== 'ok' || r.slot.id !== id) return x
    hit = true
    return fn(r.slot)
  })
  return hit ? next : null
}

export type SlotEdit = { ok: true; slots: unknown[]; label: string } | { ok: false; reason: string }
const NO_SLOT = 'That plugin slot is no longer there.'

/** "Apply saved settings": the version-differs state is handed to the plugin (main sends it on the next sync). */
export function applySavedEdit(raw: unknown, id: string): SlotEdit {
  const slots = replaceSlot(raw, id, (s) => setApplyAnyway(s, true))
  return slots ? { ok: true, slots, label: 'Apply saved settings' } : { ok: false, reason: NO_SLOT }
}

/** "Discard old settings": drops the plugin reference + blob a relink kept in `previous`. */
export function discardOldEdit(raw: unknown, id: string): SlotEdit {
  const slots = replaceSlot(raw, id, discardPrevious)
  return slots ? { ok: true, slots, label: 'Discard old settings' } : { ok: false, reason: NO_SLOT }
}

/** Relink candidates of a slot (scan cache, same category; best match first). */
export function relinkOptions(raw: unknown, id: string, installed: readonly PluginDescription[]): PluginDescription[] {
  const s = chainSlots(raw, installed).find((x) => x.slot.id === id)?.slot
  return s ? relinkCandidates(s, installed) : []
}

/** "Relink plugin...": points the slot at `d` (refused with relinkSlot's reason, e.g. old settings still kept). */
export function relinkEdit(raw: unknown, id: string, d: PluginDescription): SlotEdit {
  let reason: string | null = null
  const slots = replaceSlot(raw, id, (s) => {
    const r = relinkSlot(s, d)
    if (r.ok) return r.slot
    reason = r.reason
    return s
  })
  if (reason) return { ok: false, reason }
  return slots ? { ok: true, slots, label: `Relink to ${d.name}` } : { ok: false, reason: NO_SLOT }
}

/**
 * The scan rows the renderer gets (no paths) as plugin descriptions: usable ones only; the row key ends with the uid.
 * CLAP rows are left out: a CLAP class cannot be placed in a slot until the CLAP host and its project-format entry exist.
 */
export function installedFromRows(rows: readonly PluginRow[]): PluginDescription[] {
  return rows.flatMap((r) => (r.status === 'ok' && r.format !== 'CLAP' && r.category
    ? [{ uid: r.key.slice(r.key.lastIndexOf(':') + 1), name: r.name, vendor: r.vendor, version: r.version, format: 'VST3' as const, category: r.category, layouts: [] }]
    : []))
}

export type SlotActionRun =
  | { kind: 'none' }
  | { kind: 'panel'; panel: { action: 'relink' | 'savePreset' | 'loadPreset'; slotId: string } }
  | { kind: 'edit'; edit: SlotEdit }

/** What a slot command does on a chain: nothing (no slot offers it), open a panel (relink / presets), or one edit. */
export function runSlotAction(action: SlotAction, raw: unknown, installed: readonly PluginDescription[], prefer?: string | null): SlotActionRun {
  const s = slotForAction(action, raw, installed, prefer)
  if (!s) return { kind: 'none' }
  if (action === 'applySaved') return { kind: 'edit', edit: applySavedEdit(raw, s.id) }
  if (action === 'discardOld') return { kind: 'edit', edit: discardOldEdit(raw, s.id) }
  return { kind: 'panel', panel: { action, slotId: s.id } }
}

/** "Load plugin preset...":the preset's state becomes the slot's saved state (main sends it to the running plugin). */
export function loadPresetEdit(raw: unknown, id: string, blob: PluginStateBlob, name: string): SlotEdit {
  const slots = replaceSlot(raw, id, (s) => withState(s, blob))
  return slots ? { ok: true, slots, label: `Load preset ${name}` } : { ok: false, reason: NO_SLOT }
}
