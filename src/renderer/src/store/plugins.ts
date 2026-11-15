import { useEffect, useSyncExternalStore } from 'react'
import type { PluginDescription, PluginListResult, TrustedScanReply } from '../../../shared/plugins/scan'
import { MAX_HOSTED_SLOTS } from '../../../shared/plugins/pluginSlotProtocol'
import type { SlotLoad } from '../../../shared/music/pdcDisplay'
import { pushToastNotification } from './notifications'
import { getState as getProjectState, isViewWindow, useProjectState } from './project'
import { musicCommand } from './musicEdits'
import { SAVE_PLUGIN_SETTINGS, blobProblem, readChain, readSlot, saveRefreshCommands, sectionHasPluginSlots, slotView, type PluginStateBlob, type SlotView } from '../../../shared/plugins/pluginState'
import { installedFromRows, type SlotAction } from '../../../shared/plugins/slotActions'
import { editorKey, parseEditorKey } from '../../../shared/plugins/editorWindows'
import { registerCommands } from './commands'
import { parseHostingSettings, type HostingChange, type HostingSettings } from '../../../shared/plugins/hostGroups'
import type { PluginParamInfo } from '../../../shared/music/automationControl'
import type { PluginParamLookup } from '../../../shared/music/modulation'

/** DAW-E6b: the settings object of a `plugins:hosting:*` reply (a decoy or odd reply = defaults). */
function hostingFrom(r: unknown): HostingSettings {
  return parseHostingSettings(r && typeof r === 'object' ? (r as { settings?: unknown }).settings : null)
}

/** Plugin Browser service (DAW-E2): the only renderer code that talks to the `plugins:*` IPC. Main validates everything. */
export const pluginService = {
  list: (): Promise<PluginListResult> => window.api.plugins.list(),
  scan: (): Promise<PluginListResult> => window.api.plugins.scan(),
  cancelScan: (): Promise<{ ok: boolean }> => window.api.plugins.cancelScan(),
  /** DAW-E2c: first call (no nonce) returns the confirmation main wants shown; the second carries its nonce. */
  scanTrusted: (file: string, nonce?: string): Promise<TrustedScanReply> => window.api.plugins.scanTrusted(file, nonce),
  clearQuarantine: (file: string): Promise<PluginListResult> => window.api.plugins.clearQuarantine(file),
  /** DAW-E6b hosting modes: settings come back validated (anything odd = defaults); a change returns the new settings. */
  getHosting: async (): Promise<HostingSettings> => hostingFrom(await window.api.plugins.getHosting()),
  setHosting: async (change: HostingChange): Promise<HostingSettings | null> => {
    const r = await window.api.plugins.setHosting(change)
    return r && typeof r === 'object' && (r as { ok?: unknown }).ok === true ? hostingFrom(r) : null
  },
  addFolder: (): Promise<PluginListResult> => window.api.plugins.addFolder(),
  removeFolder: (folder: string): Promise<PluginListResult> => window.api.plugins.removeFolder(folder),
  onProgress: (cb: (p: { done: number; total: number }) => void): (() => void) => window.api.plugins.onProgress(cb),
  onChanged: (cb: () => void): (() => void) => window.api.plugins.onChanged(cb),
  /** DAW-E3a2: clears the forced bypass of a slot that crashed ("Re-enable"). */
  reenableSlot: (chain: string, slotId: string): Promise<{ ok: boolean }> => window.api.plugins.reenableSlot(chain, slotId),
  /** DAW-E4a2: this profile's presets of a plugin (names only). */
  listPresets: async (uid: string): Promise<{ ok: true; presets: PresetRow[] } | { ok: false; error: string }> => {
    try { return parsePresetList(await window.api.plugins.listPresets(uid)) } catch (e) { return { ok: false, error: (e as Error).message } }
  },
  getPreset: async (id: string): Promise<{ ok: true; name: string; state: PluginStateBlob } | { ok: false; error: string }> => {
    try {
      const r = await window.api.plugins.getPreset(id) as { ok?: unknown; name?: unknown; state?: unknown; error?: unknown }
      if (r?.ok === true && typeof r.name === 'string' && blobProblem(r.state) === null) return { ok: true, name: r.name, state: r.state as PluginStateBlob }
      return { ok: false, error: typeof r?.error === 'string' ? r.error : 'The preset could not be read.' }
    } catch (e) { return { ok: false, error: (e as Error).message } }
  },
  savePreset: async (uid: string, name: string, blob: PluginStateBlob, protectedProject: boolean): Promise<{ ok: true } | { ok: false; error: string }> => {
    try {
      const r = await window.api.plugins.savePreset(uid, name, blob, protectedProject) as { ok?: unknown; error?: unknown }
      return r?.ok === true ? { ok: true } : { ok: false, error: typeof r?.error === 'string' ? r.error : 'The preset was not saved.' }
    } catch (e) { return { ok: false, error: (e as Error).message } }
  },
}

export interface PresetRow { id: string; name: string; pluginVersion: string }
/** Main's preset list reply, checked field by field (exported for tests). */
export function parsePresetList(raw: unknown): { ok: true; presets: PresetRow[] } | { ok: false; error: string } {
  const r = raw as { ok?: unknown; presets?: unknown; error?: unknown } | null
  if (r?.ok !== true) return { ok: false, error: typeof r?.error === 'string' ? r.error : 'The presets could not be read.' }
  const list = Array.isArray(r.presets) ? r.presets : []
  return { ok: true, presets: list.flatMap((p: { id?: unknown; name?: unknown; pluginVersion?: unknown }) =>
    typeof p?.id === 'string' && typeof p.name === 'string' ? [{ id: p.id, name: p.name, pluginVersion: typeof p.pluginVersion === 'string' ? p.pluginVersion : '' }] : []) }
}

// ---- DAW-E4a2 slot actions requested by a command (Ctrl K / slot menu); the Plugins dialog carries them out ----

export interface SlotActionRequest { action: SlotAction; chain: string; slotId: string | null; n: number }
let actionReq: SlotActionRequest | null = null
let actionSeq = 0
const actionListeners = new Set<() => void>()
/** Asks the chain's Plugins dialog to run `action` on `slotId` (null = the first slot that offers it); opens the dialog. */
export function requestSlotAction(action: SlotAction, chain: string, slotId: string | null = null): void {
  actionReq = { action, chain, slotId, n: ++actionSeq }
  actionListeners.forEach((l) => l())
  setPluginsDialog(chain)
}
export function clearSlotActionRequest(n: number): void {
  if (actionReq?.n !== n) return
  actionReq = null
  actionListeners.forEach((l) => l())
}
export function useSlotActionRequest(): SlotActionRequest | null {
  return useSyncExternalStore((l) => { actionListeners.add(l); return () => actionListeners.delete(l) }, () => actionReq)
}
/** The slot last focused in a Plugins dialog (the commands prefer it). */
let focused: { chain: string; slotId: string } | null = null
export const setFocusedSlot = (chain: string, slotId: string): void => { focused = { chain, slotId } }
export const focusedSlot = (): { chain: string; slotId: string } | null => focused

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
  /** DAW-E4a2: the slot's settings notice (could not be restored / could not be saved); null = none. Kept apart from `message`. */
  settings?: string | null
  /** DAW-E6-3: load figures from the service's 1/s counters (kept from the last notice that had them). */
  metrics?: SlotLoad
  /** DAW-G2: instrument slot: output buses the plugin offers / really enabled (kept from the last notice that had them). */
  outputBuses?: number
  outputs?: number
}

/** DAW-E6-3: a notice's `metrics` (numbers only, checked here again); null when absent or malformed. */
function readMetrics(v: unknown): SlotLoad | null {
  if (typeof v !== 'object' || v === null) return null
  const m = v as Record<string, unknown>
  const num = (x: unknown, max: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= max
  if (!num(m['cpu'], 1000) || !num(m['peakCpu'], 1000) || !num(m['memoryMb'], 2 ** 20) || !num(m['underruns'], Number.MAX_SAFE_INTEGER) || !num(m['hostLate'], Number.MAX_SAFE_INTEGER)) return null
  return { cpu: m['cpu'], peakCpu: m['peakCpu'], memoryMb: m['memoryMb'], underruns: m['underruns'], hostLate: m['hostLate'] }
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
  const prev = slots.get(keyOf(chain, slotId))
  // DAW-E4a2: a settings notice changes only the slot's settings text; its running state stays as last reported
  const s: SlotRuntime = n['stateNotice'] === true
    ? { ...(prev ?? { chain, slotId, state, pluginName: str(n['pluginName'], 200) ?? '', message: null, forcedBypass: false, latency: 0 }), settings: str(n['message']) }
    : {
        chain, slotId, state, pluginName: str(n['pluginName'], 200) ?? '', message: str(n['message']),
        forcedBypass: n['forcedBypass'] === true, latency: typeof n['latency'] === 'number' && Number.isFinite(n['latency']) ? n['latency'] : 0,
        settings: prev?.settings ?? null,
      }
  // DAW-E6-3: a running slot keeps its last load figures until new ones come; a stopped slot has none
  if (n['stateNotice'] !== true && state !== 'ready' && state !== 'restarted') forgetSlotParams(chain, slotId)
  const metrics = readMetrics(n['metrics'])
  if (metrics) s.metrics = metrics
  else if (n['stateNotice'] !== true && (state === 'ready' || state === 'restarted') && prev?.metrics) s.metrics = prev.metrics
  else if (n['stateNotice'] !== true) delete s.metrics
  // DAW-G2: bus counts (1..8); a notice without them keeps the last known values
  for (const k of ['outputBuses', 'outputs'] as const) {
    const v = n[k]
    if (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 8) s[k] = v
    else if (prev?.[k] !== undefined) s[k] = prev[k]
  }
  const next = new Map(slots)
  next.delete(keyOf(chain, slotId))
  next.set(keyOf(chain, slotId), s)
  if (next.size > MAX_SLOTS) next.delete(next.keys().next().value as string)
  slots = next
  listeners.forEach((l) => l())
  return n['crashed'] === true ? `${s.pluginName || 'A plugin'} on ${trackName(chain)} stopped responding and was bypassed. Re-enable it in the track's plugins.` : null
}

/** Runtime state of one slot (tests, commands). */
export const slotRuntime = (chain: string, slotId: string): SlotRuntime | undefined => slots.get(keyOf(chain, slotId))

/** Clears the runtime state (project change, tests). */
export function resetSlotRuntime(): void {
  slots = new Map()
  paramLists = new Map()
  paramsAsked.clear()
  paramListeners.forEach((l) => l())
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

// ---- a running slot's parameters (Automate menu + Modulate picker share this one list) ----
let paramLists = new Map<string, readonly PluginParamInfo[]>()
const paramsAsked = new Set<string>()
const paramListeners = new Set<() => void>()
const subscribeParams = (l: () => void): (() => void) => { paramListeners.add(l); return () => paramListeners.delete(l) }

/** Main's `plugins:slot:params` reply, checked again (ids 0..2^32-1, names <= 64 code points, <= 4096 entries; exported for tests). */
export function parseSlotParamsReply(raw: unknown): PluginParamInfo[] {
  const r = raw as { ok?: unknown; params?: unknown } | null
  if (r?.ok !== true || !Array.isArray(r.params)) return []
  const out: PluginParamInfo[] = []
  const seen = new Set<number>()
  for (const p of r.params.slice(0, 4096) as { id?: unknown; name?: unknown }[]) {
    const id = p?.id
    if (typeof id !== 'number' || !Number.isInteger(id) || id < 0 || id > 0xFFFFFFFF || seen.has(id) || typeof p.name !== 'string' || [...p.name].length > 64) continue
    seen.add(id)
    out.push({ id, name: p.name })
  }
  return out
}

/** The listed parameters of a slot, or undefined when not (yet) known. */
export const slotParams = (chain: string, slotId: string): readonly PluginParamInfo[] | undefined => paramLists.get(keyOf(chain, slotId))

/** Asks main once for a running slot's parameter list (the host reads it once per load); no-op without the bridge. */
export function requestSlotParams(chain: string, slotId: string): void {
  const k = keyOf(chain, slotId)
  if (paramsAsked.has(k) || typeof window === 'undefined' || typeof window.api?.plugins?.slotParams !== 'function') return
  const st = slots.get(k)?.state
  if (st !== 'ready' && st !== 'restarted') return
  paramsAsked.add(k)
  void window.api.plugins.slotParams(chain, slotId).then((raw) => setSlotParams(chain, slotId, parseSlotParamsReply(raw)), () => paramsAsked.delete(k))
}

/** Sets a slot's list (main's reply; tests). */
export function setSlotParams(chain: string, slotId: string, list: readonly PluginParamInfo[]): void {
  const next = new Map(paramLists)
  next.set(keyOf(chain, slotId), list)
  if (next.size > MAX_SLOTS) next.delete(next.keys().next().value as string)
  paramLists = next
  paramListeners.forEach((l) => l())
}

/** A slot that stopped (removed, refused, crashed for good) is asked again once it runs. */
function forgetSlotParams(chain: string, slotId: string): void {
  const k = keyOf(chain, slotId)
  paramsAsked.delete(k)
  if (!paramLists.has(k)) return
  const next = new Map(paramLists)
  next.delete(k)
  paramLists = next
  paramListeners.forEach((l) => l())
}

/** Re-renders on list changes; asks for the slot's list while it runs. */
export function useSlotParams(chain: string, slotId: string): readonly PluginParamInfo[] {
  const all = useSyncExternalStore(subscribeParams, () => paramLists)
  const state = useSyncExternalStore(subscribe, () => slots.get(keyOf(chain, slotId))?.state)
  useEffect(() => { requestSlotParams(chain, slotId) }, [chain, slotId, state])
  return all.get(keyOf(chain, slotId)) ?? NO_PARAMS
}
const NO_PARAMS: readonly PluginParamInfo[] = []

/** All known lists; re-renders on change (the Modulate picker reads several slots). */
export function useAllSlotParams(): ReadonlyMap<string, readonly PluginParamInfo[]> {
  return useSyncExternalStore(subscribeParams, () => paramLists)
}

/**
 * The Modulate picker's lookup: `track` is a music track id or "master" (automation target ids), `slot` the slot id. Lists of
 * running slots are asked for on first look.
 */
export function pluginParamLookup(lists: ReadonlyMap<string, readonly PluginParamInfo[]>): PluginParamLookup {
  return (track, slot) => {
    const chain = track === 'master' ? '@master' : track
    const got = lists.get(keyOf(chain, slot))
    if (!got) requestSlotParams(chain, slot)
    return got
  }
}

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

// ---- UIREVIEW-DAW-E4a M3: the scan cache's installed plugins (the same `plugins:list` the Plugins dialog reads; no new IPC) ----
let installedCache: PluginDescription[] | null = null
let installedAsked = false
const installedListeners = new Set<() => void>()
/** Sets the installed list (the Plugins dialog passes on what it just read; tests). */
export function setInstalledPlugins(list: PluginDescription[] | null): void {
  installedCache = list
  installedListeners.forEach((l) => l())
}
function loadInstalled(): void {
  if (installedAsked || typeof window === 'undefined' || typeof window.api?.plugins?.list !== 'function' || !pluginSlotsAvailable()) return
  installedAsked = true
  const read = (): void => { void pluginService.list().then((r) => setInstalledPlugins(r.ok ? installedFromRows(r.rows) : null), () => undefined) }
  read()
  if (typeof window.api.plugins.onChanged === 'function') window.api.plugins.onChanged(read)
}
/** Installed plugins for slot status in the mixer chips; null until known (no "missing" flash, nothing shown). */
export function useInstalledPlugins(): PluginDescription[] | null {
  const v = useSyncExternalStore((l) => { installedListeners.add(l); return () => installedListeners.delete(l) }, () => installedCache)
  useEffect(loadInstalled, [])
  return v
}

/** Load status of a hosted slot as the mixer chip shows it (slotView's status). */
export type ChipStatus = SlotView['status']

/**
 * One plugin chip: `crashed` = force-bypassed after a crash (not by the user); `idle` = beyond the hosted slots, not running;
 * `status` (only when the installed list is known) = the slot's load status: missing / corrupt / newer pass audio through.
 */
export interface PluginChip { type: string; bypass: boolean; crashed: boolean; idle: boolean; status?: ChipStatus }
const PASS_THROUGH: readonly ChipStatus[] = ['missing', 'corrupt', 'newer']

/**
 * Chip entries of a chain's plugin slots for the mixer chip list (same shape as built-in inserts: `type` is the label,
 * which the chip shows as-is). A slot bypassed by the user, after a crash or not running shows as off; `crashed` / `idle`
 * tell those apart from a user bypass (UIREVIEW-DAW-E3a2 M4/L6). Slots count toward the hosted limit in chain order,
 * bypassed ones included (same rule as slotPlan.hostedSlots and the Plugins dialog).
 */
export function pluginChips(raw: unknown, runtime: Map<string, SlotRuntime>, maxHosted = MAX_HOSTED_SLOTS, installed: readonly PluginDescription[] | null = null): PluginChip[] {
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
    // UIREVIEW-DAW-E4a M3: with the installed list known, the slot's load status (a pass-through slot is not processing)
    const status = installed ? slotView(readSlot(x), installed).status : undefined
    const through = status !== undefined && PASS_THROUGH.includes(status)
    out.push({ type: name, bypass: user || crashed || idle || through, crashed, idle, ...(status !== undefined ? { status } : {}) })
  }
  return out
}

/** Chip has a problem status (missing / unreadable slot): warning marker in the strip. */
export const chipProblem = (chip?: Partial<PluginChip>): boolean => chip?.status !== undefined && PASS_THROUGH.includes(chip.status)

/** Tooltip of a mixer chip; `folded` = the chips hidden behind a "+n" chip (crashed / not running ones are named). */
export function chipTitle(c: { label: string; bypass: boolean; more?: number }, chip?: Partial<PluginChip>, folded: readonly Partial<PluginChip>[] = []): string {
  if (c.more) {
    const crashed = folded.filter((f) => f.crashed).length, idle = folded.filter((f) => f.idle).length
    const missing = folded.filter((f) => f.status === 'missing').length, unreadable = folded.filter((f) => f.status === 'corrupt' || f.status === 'newer').length
    return [`${c.more} more inserts`, crashed ? `${crashed} bypassed after a crash` : '', missing ? `${missing} missing` : '', unreadable ? `${unreadable} could not be read` : '',
      idle ? `${idle} not running` : ''].filter(Boolean).join(', ')
  }
  if (chip?.crashed) return `${c.label}: bypassed after a crash`
  // UIREVIEW-DAW-E4a M3: the full plugin name (the chip label may be shortened)
  const full = chip?.type ?? c.label
  if (chip?.status === 'missing') return `Missing plugin: ${full}. Audio passes through.`
  if (chip?.status === 'corrupt') return `Damaged plugin slot (${full}). Audio passes through.`
  if (chip?.status === 'newer') return `${full}: plugin slot from a newer version. Audio passes through.`
  if (chip?.idle) return `${c.label}: not running (up to ${MAX_HOSTED_SLOTS} plugins per track)`
  if (chip?.status === 'version-differs') return `${full}: saved settings from another version, not applied${c.bypass ? ' (bypassed)' : ''}`
  return `${c.label}${c.bypass ? ' (bypassed)' : ''}`
}

// ---- DAW-E5a plugin editor windows (design section 15). The native window belongs to the plugin host; main keeps the list.
// "Show" detaches (window shown), "Dock" parks (window hidden, listed in the music dock), "Close" closes the window. None of
// them unloads the plugin or touches audio. Keys only: `pluginEditor:master:<slot>` / `pluginEditor:t.<track>:<slot>`.

export interface EditorEntry { key: string; chain: string; slotId: string; state: 'detached' | 'parked' }
let editors: EditorEntry[] = []
let editorNotice: { key: string; message: string } | null = null
const editorListeners = new Set<() => void>()
const tellEditors = (): void => editorListeners.forEach((l) => l())

/** Editor key of a project slot (chain = track id or "@master"); null for ids that are not music ids. */
export const editorKeyOf = (chain: string, slotId: string): string | null =>
  editorKey(chain === '@master' ? { kind: 'master' } : { kind: 'track', trackId: chain }, slotId)

/** Main's `{ list, notice }` (or a bare list), checked field by field (exported for tests). */
export function applyEditorList(raw: unknown): void {
  const r = raw as { list?: unknown; notice?: unknown } | null
  const list = Array.isArray(raw) ? raw : Array.isArray(r?.list) ? r.list : []
  const next: EditorEntry[] = []
  for (const x of list.slice(0, 64)) {
    const e = x as { key?: unknown; state?: unknown }
    const k = parseEditorKey(e?.key)
    if (!k || (e.state !== 'detached' && e.state !== 'parked')) continue
    next.push({ key: e.key as string, chain: k.chain.kind === 'master' ? '@master' : k.chain.trackId, slotId: k.slotId, state: e.state })
  }
  editors = next
  const n = (r && !Array.isArray(raw) ? r.notice : null) as { key?: unknown; message?: unknown } | null
  editorNotice = n && typeof n.key === 'string' && typeof n.message === 'string' && n.message.length <= 300 ? { key: n.key, message: n.message } : (Array.isArray(raw) ? editorNotice : null)
  tellEditors()
}

export const editorsAvailable = (): boolean => typeof window !== 'undefined' && typeof window.api?.plugins?.editorOpen === 'function'
let editorsStarted = false
/** Starts listening once (editor window). */
export function startEditorList(): void {
  if (editorsStarted || !editorsAvailable()) return
  editorsStarted = true
  window.api.plugins.onEditors(applyEditorList)
  void window.api.plugins.editorList().then(applyEditorList, () => undefined)
}
export function useEditors(): { list: EditorEntry[]; notice: { key: string; message: string } | null } {
  const list = useSyncExternalStore((l) => { editorListeners.add(l); return () => editorListeners.delete(l) }, () => editors)
  const notice = useSyncExternalStore((l) => { editorListeners.add(l); return () => editorListeners.delete(l) }, () => editorNotice)
  useEffect(startEditorList, [])
  return { list, notice }
}
export const editorOf = (chain: string, slotId: string): EditorEntry | undefined => editors.find((e) => e.chain === chain && e.slotId === slotId)

/** Plugin and track names of an editor entry from the open project (main sends ids only). Exported for tests. */
export function editorNames(section: { tracks: readonly { id: string; name?: string; pluginSlots?: unknown }[]; master?: unknown }, e: Pick<EditorEntry, 'chain' | 'slotId'>): { plugin: string; track: string } {
  const owner = e.chain === '@master' ? section.master : section.tracks.find((t) => t.id === e.chain)
  const read = readChain((owner as { pluginSlots?: unknown } | undefined)?.pluginSlots)
  const slot = read.status === 'ok' ? read.slots.find((r) => r.status === 'ok' && r.slot.id === e.slotId) : undefined
  const plugin = slot?.status === 'ok' ? slot.slot.plugin.name : 'Plugin'
  const track = e.chain === '@master' ? 'Master' : (section.tracks.find((t) => t.id === e.chain)?.name ?? 'Track')
  return { plugin, track }
}

/** Plain words for main's refusal reasons (truthful: what happened, what to do). */
export const EDITOR_REFUSAL: Record<string, string> = {
  'not-running': 'The plugin is not running, so its editor cannot open. Play the song, then try again.',
  'no-project': 'Open a project first.',
  'music-studio-off': 'Music Studio is not enabled in this build.',
  locked: 'Montage Maker is locked.',
  'bad-key': 'That plugin slot is no longer there.',
  'not-open': 'That plugin editor is not open.',
}
async function editorCall(fn: () => Promise<{ ok: boolean; reason?: string }>, key: string): Promise<string | null> {
  try {
    const r = await fn()
    if (r?.ok) return null
    const message = EDITOR_REFUSAL[r?.reason ?? ''] ?? 'The plugin editor could not be opened.'
    editorNotice = { key, message }
    tellEditors()
    return message
  } catch (e) { return (e as Error).message }
}
/** Shows (detaches) a slot's editor. Returns the refusal text or null. */
export function showEditor(chain: string, slotId: string): Promise<string | null> {
  const key = editorKeyOf(chain, slotId)
  if (!key || !editorsAvailable()) return Promise.resolve(EDITOR_REFUSAL['bad-key']!)
  return editorCall(() => window.api.plugins.editorOpen(key), key)
}
export function dockEditor(key: string): Promise<string | null> { return editorsAvailable() ? editorCall(() => window.api.plugins.editorPark(key), key) : Promise.resolve(null) }
export function closeEditor(key: string): Promise<string | null> { return editorsAvailable() ? editorCall(() => window.api.plugins.editorClose(key), key) : Promise.resolve(null) }
/** Tells main which project file is open (null = none / unsaved); main decides what that means for saved placement. */
export function setEditorProject(file: string | null): void {
  if (editorsAvailable()) void window.api.plugins.editorProject(file).catch(() => undefined)
}

/**
 * The editor a command acts on: Show -> the focused slot (a Plugins dialog row), else the first parked editor; Dock -> the
 * focused slot's open editor, else the last shown one; Close -> the focused slot's editor, else the last one (exported for tests).
 */
export function editorTarget(cmd: 'show' | 'dock' | 'close', list: readonly EditorEntry[], focus: { chain: string; slotId: string } | null): { chain: string; slotId: string; key: string } | null {
  const mine = focus ? list.find((e) => e.chain === focus.chain && e.slotId === focus.slotId) : undefined
  if (cmd === 'show') {
    if (focus) { const key = editorKeyOf(focus.chain, focus.slotId); return key ? { ...focus, key } : null }
    const p = list.find((e) => e.state === 'parked')
    return p ? { chain: p.chain, slotId: p.slotId, key: p.key } : null
  }
  const pick = cmd === 'dock' ? (mine?.state === 'detached' ? mine : [...list].reverse().find((e) => e.state === 'detached')) : (mine ?? list.at(-1))
  return pick ? { chain: pick.chain, slotId: pick.slotId, key: pick.key } : null
}

/** Keeps main told which project file is open (music workspace, editor window only); main re-checks it. */
export function useEditorProject(): void {
  const { filePath } = useProjectState()
  useEffect(() => { if (!isViewWindow()) setEditorProject(filePath) }, [filePath])
}

/** POLISH-DAW-E5a P3: one Dock explanation for the Editor toggle title and the Plugin editors list tip. */
export const EDITOR_DOCK_TIP = 'Dock: hide the editor window and keep it in the Plugin editors list (the plugin keeps running)'

/**
 * FIX-DAW-E5a M2 / POLISH P4: real toggle with a fixed accessible name + aria-pressed; title describes the click action.
 */
export function editorToggle(state: EditorEntry['state'] | undefined, pluginName: string, trackName: string): { action: 'show' | 'dock'; pressed: boolean; title: string; label: string } {
  const label = `${pluginName} editor on ${trackName}`
  return state === 'detached'
    ? { action: 'dock', pressed: true, title: EDITOR_DOCK_TIP, label }
    : { action: 'show', pressed: false, title: 'Show the plugin editor window', label }
}

/** FIX-DAW-E5a L2 / POLISH P3: tooltips of the Plugin editors list buttons ("Dock" stays, spec section 15). */
export const EDITOR_LIST_TIPS = {
  dock: EDITOR_DOCK_TIP,
  show: 'Show the plugin editor window',
  close: 'Close the window; the plugin keeps running'
} as const

/** FIX-DAW-E5a L4: the notice when an editor command has nothing to act on (never a silent no-op). */
export const EDITOR_NO_TARGET: Record<'show' | 'dock' | 'close', string> = {
  show: "Open a track's Plugins dialog and pick a plugin first.",
  dock: 'No plugin editor window is shown.',
  close: 'No plugin editor is open.'
}

/** Runs one editor command against the current list and focused slot; with no target it tells the user (exported for tests). */
export function runEditorCommand(cmd: 'show' | 'dock' | 'close', notify: (text: string) => void = pushToastNotification): void {
  const t = editorTarget(cmd, editors, focused)
  if (!t) { notify(EDITOR_NO_TARGET[cmd]); return }
  if (cmd === 'show') void showEditor(t.chain, t.slotId)
  else if (cmd === 'dock') void dockEditor(t.key)
  else void closeEditor(t.key)
}

/** Registry bindings of the three editor commands (music workspace, editor window). */
export function usePluginEditorCommands(): void {
  useEffect(() => registerCommands({
    'music.pluginEditorShow': { run: () => runEditorCommand('show') },
    'music.pluginEditorDock': { run: () => runEditorCommand('dock') },
    'music.pluginEditorClose': { run: () => runEditorCommand('close') },
  }), [])
}

/** DAW-E6c: every slot's runtime state (performance panel rows and dropout attribution). */
export const allSlotRuntime = (): ReadonlyMap<string, SlotRuntime> => slots
export function useAllSlotRuntime(): ReadonlyMap<string, SlotRuntime> {
  return useSyncExternalStore(subscribe, () => slots)
}

/** Runtime state of every slot of one chain (track id or "@master"). */
export function useChainRuntime(chain: string): Map<string, SlotRuntime> {
  const all = useSyncExternalStore(subscribe, () => slots)
  const out = new Map<string, SlotRuntime>()
  for (const s of all.values()) if (s.chain === chain) out.set(s.slotId, s)
  return out
}
