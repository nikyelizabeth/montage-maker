import { useSyncExternalStore } from 'react'
import type { PluginListResult, TrustedScanReply } from '../../../shared/plugins/scan'
import { MAX_HOSTED_SLOTS } from '../../../shared/plugins/pluginSlotProtocol'
import { pushToastNotification } from './notifications'
import { getState as getProjectState } from './project'
import { musicCommand } from './musicEdits'
import { SAVE_PLUGIN_SETTINGS, saveRefreshCommands, sectionHasPluginSlots } from '../../../shared/plugins/pluginState'

/** Plugin Browser service (DAW-E2): the only renderer code that talks to the `plugins:*` IPC. Main validates everything. */
export const pluginService = {
  list: (): Promise<PluginListResult> => window.api.plugins.list(),
  scan: (): Promise<PluginListResult> => window.api.plugins.scan(),
  cancelScan: (): Promise<{ ok: boolean }> => window.api.plugins.cancelScan(),
  /** DAW-E2c: first call (no nonce) returns the confirmation main wants shown; the second carries its nonce. */
  scanTrusted: (file: string, nonce?: string): Promise<TrustedScanReply> => window.api.plugins.scanTrusted(file, nonce),
  clearQuarantine: (file: string): Promise<PluginListResult> => window.api.plugins.clearQuarantine(file),
  addFolder: (): Promise<PluginListResult> => window.api.plugins.addFolder(),
  removeFolder: (folder: string): Promise<PluginListResult> => window.api.plugins.removeFolder(folder),
  onProgress: (cb: (p: { done: number; total: number }) => void): (() => void) => window.api.plugins.onProgress(cb),
  onChanged: (cb: () => void): (() => void) => window.api.plugins.onChanged(cb),
  /** DAW-E3a2: clears the forced bypass of a slot that crashed ("Re-enable"). */
  reenableSlot: (chain: string, slotId: string): Promise<{ ok: boolean }> => window.api.plugins.reenableSlot(chain, slotId),
}

// ---- DAW-E4a2 save refresh ----

export interface SaveRefreshDeps {
  /** Main's `plugins:captureStates` (absent in windows without the bridge). */
  capture: (() => Promise<unknown>) | null
  /** The open project's music section. */
  music: () => unknown
  /** Runs ONE `setPluginSlots` without an undo entry; returns the refusal or null. */
  run: (target: string, slots: unknown[]) => string | null
}

const defaultSaveDeps = (): SaveRefreshDeps => ({
  capture: typeof window !== 'undefined' && typeof window.api?.plugins?.captureStates === 'function' ? () => window.api.plugins.captureStates() : null,
  music: () => (getProjectState().project as { music?: unknown }).music,
  run: (target, slots) => musicCommand({ op: 'setPluginSlots', target, slots, label: SAVE_PLUGIN_SETTINGS }, { noUndo: true }),
})

/**
 * DAW-E4a2: before a project is written, the current settings of every running hosted plugin go into its slot (one
 * undo-free `setPluginSlots` per changed chain). A slot main could not read keeps its old blob (main showed a notice);
 * a project without plugin slots never asks main. Never throws: a failed refresh only means the old settings are saved.
 * Returns the number of chains updated.
 */
export async function refreshPluginStatesForSave(over: Partial<SaveRefreshDeps> = {}): Promise<number> {
  const deps = { ...defaultSaveDeps(), ...over }
  if (!deps.capture || !sectionHasPluginSlots(deps.music())) return 0
  let reply: unknown
  try { reply = await deps.capture() } catch { return 0 }
  let n = 0
  // the section is read again after the await: an edit made meanwhile is kept (refreshChainStates works on the live chain)
  for (const c of saveRefreshCommands(deps.music(), reply)) if (deps.run(c.target, c.slots) === null) n++
  return n
}

// ---- DAW-E3a2 hosted plugin slot state (from main's `plugins:slot` notices) ----

/** Runtime state of one project plugin slot as main reports it (never stored in the project). */
export interface SlotRuntime {
  chain: string
  slotId: string
  pluginName: string
  state: string
  message: string | null
  forcedBypass: boolean
  latency: number
}

const MAX_SLOTS = 256
let slots = new Map<string, SlotRuntime>()
const listeners = new Set<() => void>()
const keyOf = (chain: string, slotId: string): string => `${chain}#${slotId}`
const str = (v: unknown, max = 300): string | null => (typeof v === 'string' && v.length <= max ? v : null)

/**
 * Applies one notice (exported for tests). Untrusted shape: checked field by field; a crash returns the toast text
 * naming the plugin and the track (`trackName` resolves the chain id; "@master" = Master).
 */
export function applySlotNotice(raw: unknown, trackName: (chain: string) => string): string | null {
  if (typeof raw !== 'object' || raw === null) return null
  const n = raw as Record<string, unknown>
  const chain = str(n['chain'], 128), slotId = str(n['slotId'], 128), state = str(n['state'], 32)
  if (!chain || !slotId || !state) return null
  const s: SlotRuntime = {
    chain, slotId, state, pluginName: str(n['pluginName'], 200) ?? '', message: str(n['message']),
    forcedBypass: n['forcedBypass'] === true, latency: typeof n['latency'] === 'number' && Number.isFinite(n['latency']) ? n['latency'] : 0,
  }
  const next = new Map(slots)
  next.set(keyOf(chain, slotId), s)
  if (next.size > MAX_SLOTS) next.delete(next.keys().next().value as string)
  slots = next
  listeners.forEach((l) => l())
  return n['crashed'] === true ? `${s.pluginName || 'A plugin'} on ${trackName(chain)} stopped responding and was bypassed. Re-enable it in the track's plugins.` : null
}

/** Clears the runtime state (project change, tests). */
export function resetSlotRuntime(): void {
  slots = new Map()
  listeners.forEach((l) => l())
}

/** True in a window whose bridge exposes hosted plugin slots (the editor; main refuses everything else). */
export const pluginSlotsAvailable = (): boolean => typeof window !== 'undefined' && typeof window.api?.plugins?.onSlot === 'function'

let started = false
/** Track name of a chain id in the open project ("@master" = Master); the id itself when unknown. */
function projectTrackName(chain: string): string {
  if (chain === '@master') return 'Master'
  const music = (getProjectState().project as { music?: { tracks?: { id?: unknown; name?: unknown }[] } }).music
  const t = Array.isArray(music?.tracks) ? music.tracks.find((x) => x?.id === chain) : undefined
  return typeof t?.name === 'string' ? t.name : chain
}
/** Starts listening once (editor window). */
export function startSlotNotices(trackName: (chain: string) => string = projectTrackName): void {
  if (started || !window.api?.plugins?.onSlot) return
  started = true
  window.api.plugins.onSlot((raw) => {
    const toast = applySlotNotice(raw, trackName)
    if (toast) pushToastNotification(toast)
  })
}

const subscribe = (l: () => void): (() => void) => { listeners.add(l); return () => listeners.delete(l) }

// ---- which chain's Plugins dialog is open (strip click or the "Insert plugin..." command) ----
let dialogChain: string | null = null
const dialogListeners = new Set<() => void>()
/** Opens the Plugins dialog of a chain (track id or "@master"); null closes it. */
export function setPluginsDialog(chain: string | null): void {
  if (dialogChain === chain) return
  dialogChain = chain
  dialogListeners.forEach((l) => l())
}
/** Chain whose Plugins dialog is open, or null. */
export function usePluginsDialog(): string | null {
  return useSyncExternalStore((l) => { dialogListeners.add(l); return () => dialogListeners.delete(l) }, () => dialogChain)
}

/** One plugin chip: `crashed` = force-bypassed after a crash (not by the user); `idle` = beyond the hosted slots, not running. */
export interface PluginChip { type: string; bypass: boolean; crashed: boolean; idle: boolean }

/**
 * Chip entries of a chain's plugin slots for the mixer chip list (same shape as built-in inserts: `type` is the label,
 * which the chip shows as-is). A slot bypassed by the user, after a crash or not running shows as off; `crashed` / `idle`
 * tell those apart from a user bypass (UIREVIEW-DAW-E3a2 M4/L6). Slots count toward the hosted limit in chain order,
 * bypassed ones included (same rule as slotPlan.hostedSlots and the Plugins dialog).
 */
export function pluginChips(raw: unknown, runtime: Map<string, SlotRuntime>, maxHosted = MAX_HOSTED_SLOTS): PluginChip[] {
  if (!Array.isArray(raw)) return []
  const out: PluginChip[] = []
  let hosted = 0
  for (const x of raw) {
    if (typeof x !== 'object' || x === null) continue
    const s = x as { id?: unknown; bypass?: unknown; plugin?: { name?: unknown } }
    const name = typeof s.plugin?.name === 'string' ? s.plugin.name : 'Plugin'
    const user = s.bypass === true
    const crashed = !user && typeof s.id === 'string' && runtime.get(s.id)?.forcedBypass === true
    const idle = typeof s.id === 'string' && hosted++ >= maxHosted
    out.push({ type: name, bypass: user || crashed || idle, crashed, idle })
  }
  return out
}

/** Tooltip of a mixer chip; `folded` = the chips hidden behind a "+n" chip (crashed / not running ones are named). */
export function chipTitle(c: { label: string; bypass: boolean; more?: number }, chip?: Partial<PluginChip>, folded: readonly Partial<PluginChip>[] = []): string {
  if (c.more) {
    const crashed = folded.filter((f) => f.crashed).length, idle = folded.filter((f) => f.idle).length
    return [`${c.more} more inserts`, crashed ? `${crashed} bypassed after a crash` : '', idle ? `${idle} not running` : ''].filter(Boolean).join(', ')
  }
  if (chip?.crashed) return `${c.label}: bypassed after a crash`
  if (chip?.idle) return `${c.label}: not running (up to ${MAX_HOSTED_SLOTS} plugins per track)`
  return `${c.label}${c.bypass ? ' (bypassed)' : ''}`
}

/** Runtime state of every slot of one chain (track id or "@master"). */
export function useChainRuntime(chain: string): Map<string, SlotRuntime> {
  const all = useSyncExternalStore(subscribe, () => slots)
  const out = new Map<string, SlotRuntime>()
  for (const s of all.values()) if (s.chain === chain) out.set(s.slotId, s)
  return out
}
