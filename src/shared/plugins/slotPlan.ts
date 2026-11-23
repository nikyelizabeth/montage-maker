/**
 * DAW-E3a2 (design section 14, "Main: from plugin key to launch"): which project plugin slots run in the audio service and
 * with what launch request. Pure: no I/O. The renderer never supplies a path: the plugin is looked up in this profile's
 * scan cache by uid (+ category); the binary is re-checked by handle in the service (size/mtime from the cache entry).
 */
import { getStandardLayout } from '../music/channelLayout'
import { RACK_HOSTED_LIMIT } from '../music/rack'
import { rackServiceSlot, rackSlotIds, trackRack } from '../music/rackWire'
import { containerNameFor, loadDecision, type ProjectPluginPolicy, type SandboxSubject } from '../sandbox/policy'
import { negotiateBus } from './busNegotiation'
import { readChain, slotView, type PluginRef, type PluginStateBlob } from './pluginState'
import { INSTRUMENT_SLOT, MASTER_CHAIN, MAX_HOSTED_SLOTS, validPluginPath } from './pluginSlotProtocol'
import type { PluginDescription, ScanCache, ScanCacheEntry } from './scan'

/** One project slot the service should run: `chain` = graph track id or "@master", `slot` = service slot index 0..3, or -1 = the track's instrument (DAW-E3b). */
export interface HostedSlot {
  chain: string
  slot: number
  slotId: string
  plugin: PluginRef
  bypass: boolean
  mix: number
  /** DAW-E4a: the saved state to hand to the host (slotView restoreState); decoded only when it is sent. */
  restore: PluginStateBlob | null
  /**
   * DAW-E4a: never replace the saved blob from the running plugin on save (a state from another version/platform that
   * is kept but not applied: the plugin runs with defaults, so its state must not overwrite the kept one).
   */
  keepBlob: boolean
  /** Installed plugin version (recorded in a blob made from this slot's state). */
  pluginVersion: string
  /**
   * DAW-G2: instrument slot only: stereo output buses to enable = 1 + the highest bus a linked aux channel plays
   * (`MusicTrack.instrumentOutput`); absent = the main bus only.
   */
  outputs?: number
}

/** DAW-G2: 1 + the highest output bus an aux channel of `section` plays for instrument track `chain` (undefined = none linked). */
export function linkedSlotOutputs(section: { tracks?: unknown }, chain: string): number | undefined {
  let top = 0
  if (Array.isArray(section.tracks))
    for (const t of section.tracks) {
      if (!isObj(t) || t['type'] !== 'aux' || !isObj(t['instrumentOutput'])) continue
      const o = t['instrumentOutput']
      if (o['track'] === chain && Number.isInteger(o['bus']) && (o['bus'] as number) >= 1 && (o['bus'] as number) <= 7) top = Math.max(top, o['bus'] as number)
    }
  return top > 0 ? top + 1 : undefined
}

/** A project slot that does not run in the service, with the reason shown on it (overflow beyond the 4 hosted slots). */
export interface SlotSkip { chain: string; slotId: string; message: string }

export const HOSTED_LIMIT_NOTICE = `Not running: up to ${MAX_HOSTED_SLOTS} hosted plugins per track for now. Audio passes through this slot.`
/** DAW-E3b: a track plays one hosted instrument (the first instrument slot of its chain). */
export const ONE_INSTRUMENT_NOTICE = 'Not running: a track plays one instrument plugin (the first one in its list).'
export const RACK_INSTRUMENT_NOTICE = 'Not running: a rack layer needs an instrument plugin.'
export const MASTER_INSTRUMENT_NOTICE ='Not running: an instrument plugin needs an instrument track.'

interface SectionLike { tracks?: unknown; master?: unknown }
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Installed (not quarantined) plugin descriptions of a scan cache. */
export function installedPlugins(cache: ScanCache): PluginDescription[] {
  return cache.entries.filter((e) => !e.quarantine).flatMap((e) => e.plugins)
}

/**
 * The slots of a music section that start a host: per chain, in list order, slots whose view says `host` (installed,
 * readable, not newer), at most MAX_HOSTED_SLOTS effects; later ones are listed in `skipped`. DAW-E3b: the first INSTRUMENT
 * slot of a track chain is the track's instrument and runs as service slot -1 (INSTRUMENT_SLOT, its own host, the track's
 * source); further instrument slots and an instrument slot on the master are skipped with a notice. The project format is
 * unchanged (an instrument is a `pluginSlots` entry with `plugin.category: 'instrument'`).
 */
export function hostedSlots(section: SectionLike, installed: readonly PluginDescription[]): { slots: HostedSlot[]; skipped: SlotSkip[] } {
  const slots: HostedSlot[] = []
  const skipped: SlotSkip[] = []
  const chains: { chain: string; raw: unknown; midi: boolean; rack: boolean; ids: string[] }[] = []
  if (Array.isArray(section.tracks)) for (const t of section.tracks) if (isObj(t) && typeof t['id'] === 'string') chains.push({ chain: t['id'], raw: t['pluginSlots'], midi: t['type'] === 'instrument', rack: trackRack(t) !== null, ids: rackSlotIds(t) }) // same rule as the model's setPluginSlots
  if (isObj(section.master)) chains.push({ chain: MASTER_CHAIN, raw: section.master['pluginSlots'], midi: false, rack: false, ids: [] })
  for (const { chain, raw, midi, rack, ids } of chains) {
    const c = readChain(raw)
    if (c.status !== 'ok') continue
    let n = 0
    let instrument = false
    for (const r of c.slots) {
      if (r.status !== 'ok') continue
      const view = slotView(r, installed)
      if (view.engine !== 'host') continue
      if (rack) { // MX-racksd2: a rack track hosts its first RACK_HOSTED_LIMIT plugins as instruments at slots -1 - k (k = list index)
        const k = ids.indexOf(r.slot.id)
        if (k < 0 || k >= RACK_HOSTED_LIMIT) { skipped.push({ chain, slotId: r.slot.id, message: HOSTED_LIMIT_NOTICE }); continue }
        if (r.slot.plugin.category !== 'instrument') { skipped.push({ chain, slotId: r.slot.id, message: RACK_INSTRUMENT_NOTICE }); continue }
        const mixR = Number.isFinite(r.slot.mix) ? Math.min(1, Math.max(0, r.slot.mix)) : 1
        const foundR = installed.find((p) => p.uid === r.slot.plugin.uid && p.category === r.slot.plugin.category)
        slots.push({ chain, slot: rackServiceSlot(k), slotId: r.slot.id, plugin: r.slot.plugin, bypass: r.slot.bypass === true, mix: mixR, restore: view.restoreState && r.slot.state ? r.slot.state : null, keepBlob: view.status === 'version-differs', pluginVersion: foundR?.version ?? r.slot.plugin.version })
        continue
      }
      const mix = Number.isFinite(r.slot.mix) ? Math.min(1, Math.max(0, r.slot.mix)) : 1
      const found = installed.find((p) => p.uid === r.slot.plugin.uid && p.category === r.slot.plugin.category)
      const state = {
        restore: view.restoreState && r.slot.state ? r.slot.state : null,
        keepBlob: view.status === 'version-differs',
        pluginVersion: found?.version ?? r.slot.plugin.version,
      }
      if (r.slot.plugin.category === 'instrument') {
        if (!midi) { skipped.push({ chain, slotId: r.slot.id, message: MASTER_INSTRUMENT_NOTICE }); continue }
        if (instrument) { skipped.push({ chain, slotId: r.slot.id, message: ONE_INSTRUMENT_NOTICE }); continue }
        instrument = true
        const outputs = linkedSlotOutputs(section, chain) // DAW-G2
        slots.push({ chain, slot: INSTRUMENT_SLOT, slotId: r.slot.id, plugin: r.slot.plugin, bypass: r.slot.bypass === true, mix, ...state, ...(outputs !== undefined ? { outputs } : {}) })
        continue
      }
      if (n >= MAX_HOSTED_SLOTS) { skipped.push({ chain, slotId: r.slot.id, message: HOSTED_LIMIT_NOTICE }); continue }
      slots.push({ chain, slot: n++, slotId: r.slot.id, plugin: r.slot.plugin, bypass: r.slot.bypass === true, mix, ...state })
    }
  }
  return { slots, skipped }
}

export interface SlotPlanContext {
  protectedProject: boolean
  projectPolicy?: ProjectPluginPolicy
  /** A protected profile is unlocked in this session (Trusted plugins refused). */
  protectedSessionUnlocked: boolean
  /** The current profile is protected (host crash dumps off). */
  protectedProfile: boolean
  denyRoots: string[]
  memoryLimitMb?: number
}

export interface SlotLaunch {
  path: string
  uid: string
  trusted: boolean
  container: string
  memoryLimitMb: number
  protectedProfile: boolean
  size: number
  mtimeMs: number
}

export type SlotPlan = { ok: true; launch: SlotLaunch; notice: string | null } | { ok: false; message: string }

const UID = /^[A-Za-z0-9-]{1,64}$/

function entryFor(cache: ScanCache, ref: PluginRef): { entry: ScanCacheEntry; desc: PluginDescription } | null {
  for (const entry of cache.entries) {
    if (entry.quarantine) continue
    const desc = entry.plugins.find((p) => p.uid === ref.uid && p.category === ref.category && p.format === ref.format)
    if (desc) return { entry, desc }
  }
  return null
}

/**
 * Launch request for one hosted slot, or the message shown on the slot. The engine's insert point (effects) and an
 * instrument's track source (DAW-E3b) are stereo, so the plugin must run as 2.0 (exact or lossless upmix of a stereo
 * bus); anything else is refused, never silently dropped.
 * Codex decision (E3a2): the container name uses size + mtime as the binary identity until the scan cache records a
 * SHA-256. DAW-E3d: sandboxed slots load too; main swaps `path` for the staged copy before the add (audioPluginSlots.ts).
 */
export function planSlot(ref: PluginRef, cache: ScanCache, ctx: SlotPlanContext): SlotPlan {
  // DAW-E3b: instruments run too (slot -1, the track's source): MIDI in, a stereo main output (no input bus)
  const hit = entryFor(cache, ref)
  if (!hit) {
    const q = cache.entries.find((e) => e.quarantine && e.plugins.some((p) => p.uid === ref.uid))
    return { ok: false, message: q ? `${ref.name} is quarantined and is not loaded.` : `${ref.name} is not installed or not scanned. Audio passes through.` }
  }
  const { entry, desc } = hit
  const subject: SandboxSubject = {
    id: desc.uid, kind: 'vst3', name: desc.name, vendor: desc.vendor, binaryHash: `${entry.size}-${entry.mtimeMs}`,
    trust: entry.trustedScan ? 'trusted' : 'sandboxed', network: null, dataRoots: [], grants: [], quarantine: null,
    memoryLimitMb: ctx.memoryLimitMb ?? 2048,
  }
  const d = loadDecision(subject, { protectedProject: ctx.protectedProject, projectPolicy: ctx.projectPolicy ?? 'any', protectedSessionUnlocked: ctx.protectedSessionUnlocked, denyRoots: ctx.denyRoots })
  if (!d.load) return { ok: false, message: `${desc.name} is not loaded: ${d.reason}.` }
  const stereo = getStandardLayout('2.0')
  if (!stereo) return { ok: false, message: 'Stereo layout unavailable.' }
  const bus = negotiateBus(stereo, ref.category, desc.layouts, desc.name)
  if (!bus.ok) return { ok: false, message: bus.message }
  if (bus.pluginChannels !== 2) return { ok: false, message: `${desc.name} runs as ${bus.pluginLayout.name ?? `${bus.pluginChannels} channels`}; only stereo ${ref.category === 'instrument' ? 'instruments' : 'plugins'} can run on a track for now.` }
  if (!validPluginPath(entry.displayPath)) return { ok: false, message: `${desc.name}: the plugin path is not supported.` }
  if (!UID.test(desc.uid)) return { ok: false, message: `${desc.name}: unsupported plugin id.` }
  const launch: SlotLaunch = {
    path: entry.displayPath, uid: desc.uid, trusted: !d.launch.sandboxed, container: d.launch.sandboxed ? (d.launch.containerName ?? containerNameFor(desc.uid, subject.binaryHash)) : '',
    memoryLimitMb: Math.min(8192, Math.max(64, d.launch.memoryLimitMb)), protectedProfile: ctx.protectedProfile, size: entry.size, mtimeMs: entry.mtimeMs,
  }
  return { ok: true, launch, notice: bus.notice }
}

/**
 * UIREVIEW-DAW-E3b M2: plain words for the service's fixed reason names (PLUGIN_SLOT_REASONS). The raw code never
 * reaches the user text; an unknown reason gets a generic sentence.
 */
const REASON_TEXT: Record<string, string> = {
  'load-failed': 'The plugin could not be loaded.',
  'layout-refused': 'The plugin does not accept a stereo layout.',
  'bad-region': 'The plugin host could not connect to the audio engine.',
  'bad-args': 'The plugin host could not start.',
  'launch-failed': 'The plugin host could not start.',
  'timeout': 'The plugin did not answer in time.',
  'crashed': 'The plugin crashed while starting.',
  'hung': 'The plugin stopped responding.',
  'stopped': 'The plugin host stopped.',
  'restart limit': 'It crashed too often.',
  'host-shared': 'Another plug-in in its host stopped.', // DAW-E6b: a group mate was restarted
}
export function slotReasonText(reason?: string): string {
  return (reason !== undefined && Object.prototype.hasOwnProperty.call(REASON_TEXT, reason) ? REASON_TEXT[reason] : undefined) ?? 'The plugin host reported a problem.'
}

/**
 * UIREVIEW-DAW-E3b M1: the Instrument picker's value text follows the RUNTIME state of the track's instrument slot
 * (never the scan status): "Current: X" only while it runs; otherwise it says why it is silent. Never "Playing".
 */
export function instrumentPickerLabel(name: string | null, bypass: boolean, rt?: { state: string; forcedBypass: boolean }): string {
  if (name === null) return 'Built-in synth (choose a plugin)'
  if (bypass) return `${name} (bypassed)`
  if (rt?.forcedBypass) return `${name} (not running)`
  if (rt?.state === 'ready' || rt?.state === 'restarted') return `Current: ${name}`
  if (rt?.state === 'pending' || rt?.state === 'starting') return `${name} (starting)`
  return `${name} (not running)`
}

/**
 * DAW-E3d: plain words for the service's launch-failure detail token (PLUGIN_SLOT_DETAILS); 'other'/unknown adds nothing.
 * Diagnosable without a path: the token says which step failed.
 */
const DETAIL_TEXT: Record<string, string> = {
  'host-hash': 'The plugin host copy did not match the installed one.',
  'host-missing': 'The plugin host is missing from this installation.',
  'sandbox-profile': 'The plugin sandbox could not be set up.',
  'access-denied': 'Windows refused to start the sandboxed plugin host.',
  'stage': 'The sandbox copy of the plugin was refused.',
  'memory': 'The memory limit for the plugin could not be applied.',
}
export function slotDetailText(detail?: string): string | null {
  return detail !== undefined && Object.prototype.hasOwnProperty.call(DETAIL_TEXT, detail) ? DETAIL_TEXT[detail]! : null
}

/** User text for a service refusal / state (fixed reason names only, shown in plain words). */
export function slotStateText(name: string, state: string, reason?: string, trusted?: boolean, instrument = false, detail?: string): string | null {
  // DAW-E3b: a hosted instrument that does not run leaves its track silent (there is no input to pass through)
  const after = instrument ? 'The track is silent.' : 'Audio passes through.'
  switch (state) {
    case 'refused': {
      if (reason === 'load-failed' && trusted === false) return `${name} cannot run in the plugin sandbox yet. Use "Scan as Trusted..." in Plugins only if you trust it.`
      const why = slotDetailText(detail)
      return `${name} could not start. ${slotReasonText(reason)}${why ? ` ${why}` : ''} ${after}`
    }
    case 'crashed': return `${name} stopped responding and was bypassed.`
    case 'unavailable': return `${name} crashed repeatedly and is off for this session. ${after}`
    // DAW-E6b: a group mate of a plug-in that crashed (shared host process): restarted with its settings, not bypassed
    case 'restarted': return reason === 'host-shared' ? `${name} restarted because another plug-in in its host stopped. Its settings were restored; changes since the last save may be lost and its editor was closed.` : null
    default: return null
  }
}
