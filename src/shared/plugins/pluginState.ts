/**
 * DAW-E4: hosted-plugin slots and their saved state inside the music section (pure; no Node, no DOM).
 *
 * Where: `track.pluginSlots` and `master.pluginSlots` (arrays). Older builds do not know the key and keep it
 * unchanged (music model rule: unknown keys are kept), so a project round-trips through them untouched.
 *
 * Rules (task DAW-E4):
 *  - A slot's state is an OPAQUE, versioned blob (base64 + byte count + CRC-32). It is never interpreted or
 *    executed here or in main; only the plugin host hands it to the plugin. Size caps apply before decoding.
 *  - A slot that fails validation is `corrupt`: kept byte for byte, never edited, passes audio through.
 *    It never makes the rest of the music section corrupt (validation happens per slot, outside readMusic).
 *  - A slot whose plugin is not installed is `missing`: kept with its reference and blob, passes audio through.
 *  - A state saved by another plugin version or platform is kept and flagged (`version-differs`), not applied
 *    unless the user chooses to (`applyAnyway`).
 *  - Relink points the slot at a replacement plugin; the old reference and blob are kept in `previous` until the
 *    user discards them.
 *  - Unknown keys at every level are kept (helpers spread, never rebuild).
 *  - Protected projects: the music section lives inside the protected envelope, so blobs are encrypted with the
 *    project; nothing here writes files.
 */
import { isFiniteNum, isMusicId, isObj } from '../music/check'
import type { PluginCategory, PluginDescription } from './scan'

export const PLUGIN_SLOT_VERSION = 1
export const PLUGIN_STATE_VERSION = 1

export const PLUGIN_STATE_CAPS = {
  /** Plugin slots per track or master chain. */
  slotsPerChain: 16,
  /** Decoded bytes of one state blob (16 MiB). */
  stateBytes: 16 * 1024 * 1024,
  /** Decoded bytes of all blobs in one music section (128 MiB). */
  totalStateBytes: 128 * 1024 * 1024,
  text: 256,
} as const

export interface PluginRef {
  format: 'VST3'
  uid: string
  name: string
  vendor: string
  version: string
  category: PluginCategory
  [unknown: string]: unknown
}

export interface PluginStateBlob {
  v: number
  encoding: 'base64'
  data: string
  /** Decoded length. */
  bytes: number
  /** CRC-32 of the decoded bytes, 8 lower-case hex digits (corruption check, not a security measure). */
  crc32: string
  /** Plugin version that produced the state. */
  pluginVersion: string
  /** Platform that produced it ("win32-x64"). */
  platform: string
  [unknown: string]: unknown
}

export interface PluginSlotPrevious {
  plugin: PluginRef
  state?: PluginStateBlob
  [unknown: string]: unknown
}

export interface PluginSlot {
  v: number
  id: string
  plugin: PluginRef
  bypass: boolean
  /** Dry/wet, 0..1 (C8 rule). */
  mix: number
  /** Saved plugin state (runs after the built-in inserts, in list order). */
  state?: PluginStateBlob
  /** The user chose to apply a state from another plugin version/platform. */
  applyAnyway?: boolean
  /** Set by relink: the replaced plugin and its blob, kept until discarded. */
  previous?: PluginSlotPrevious
  [unknown: string]: unknown
}

export type SlotRead =
  | { status: 'ok'; slot: PluginSlot; raw: unknown }
  | { status: 'newer'; raw: unknown; notice: string }
  | { status: 'corrupt'; raw: unknown; reason: string; notice: string }

// ---- base64 + CRC-32 (pure) ----

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const B64_RE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/
const B64_INDEX = (() => {
  const t = new Int16Array(128).fill(-1)
  for (let i = 0; i < B64.length; i++) t[B64.charCodeAt(i)] = i
  return t
})()

/** Decoded length of a well-formed base64 string (no decoding). */
export function base64Length(s: string): number {
  if (s.length === 0) return 0
  const pad = s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0
  return (s.length / 4) * 3 - pad
}

export function decodeBase64(s: string): Uint8Array {
  if (!B64_RE.test(s)) throw new Error('not base64')
  const out = new Uint8Array(base64Length(s))
  let o = 0
  for (let i = 0; i < s.length; i += 4) {
    const a = B64_INDEX[s.charCodeAt(i)]
    const b = B64_INDEX[s.charCodeAt(i + 1)]
    const c = s[i + 2] === '=' ? 0 : B64_INDEX[s.charCodeAt(i + 2)]
    const d = s[i + 3] === '=' ? 0 : B64_INDEX[s.charCodeAt(i + 3)]
    const n = (a << 18) | (b << 12) | (c << 6) | d
    if (o < out.length) out[o++] = (n >> 16) & 255
    if (o < out.length) out[o++] = (n >> 8) & 255
    if (o < out.length) out[o++] = n & 255
  }
  return out
}

export function encodeBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0)
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63]
    s += i + 1 < bytes.length ? B64[(n >> 6) & 63] : '='
    s += i + 2 < bytes.length ? B64[n & 63] : '='
  }
  return s
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export function crc32(bytes: Uint8Array): string {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8)
  return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0')
}

// ---- validation ----

const UID_RE = /^[A-Za-z0-9:._-]{1,64}$/
// eslint-disable-next-line no-control-regex
const BAD_TEXT = /[\u0000-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/
const isText = (v: unknown, allowEmpty = true): v is string =>
  typeof v === 'string' && v.length <= PLUGIN_STATE_CAPS.text && !BAD_TEXT.test(v) && (allowEmpty || v.trim().length > 0)

function refProblem(v: unknown): string | null {
  if (!isObj(v)) return 'plugin reference is not an object'
  if (v.format !== 'VST3') return 'plugin format is not VST3'
  if (typeof v.uid !== 'string' || !UID_RE.test(v.uid)) return 'plugin id is invalid'
  if (!isText(v.name, false)) return 'plugin name is invalid'
  if (!isText(v.vendor) || !isText(v.version)) return 'plugin vendor or version is invalid'
  if (v.category !== 'effect' && v.category !== 'instrument') return 'plugin category is invalid'
  return null
}

/** Checks a blob WITHOUT trusting it: caps are checked on the string length before anything is decoded. */
export function blobProblem(v: unknown): string | null {
  if (!isObj(v)) return 'state is not an object'
  if (v.v !== PLUGIN_STATE_VERSION) return typeof v.v === 'number' && v.v > PLUGIN_STATE_VERSION ? 'state is from a newer version' : 'state version is invalid'
  if (v.encoding !== 'base64') return 'state encoding is not base64'
  if (typeof v.bytes !== 'number' || !Number.isSafeInteger(v.bytes) || v.bytes < 0 || v.bytes > PLUGIN_STATE_CAPS.stateBytes) return 'state size is invalid or too large'
  if (typeof v.data !== 'string' || v.data.length > Math.ceil(PLUGIN_STATE_CAPS.stateBytes / 3) * 4) return 'state data is missing or too large'
  if (v.data.length % 4 !== 0 || !B64_RE.test(v.data)) return 'state data is not valid base64'
  if (base64Length(v.data) !== v.bytes) return 'state size does not match its data'
  if (typeof v.crc32 !== 'string' || !/^[0-9a-f]{8}$/.test(v.crc32)) return 'state checksum is missing'
  if (crc32(decodeBase64(v.data)) !== v.crc32) return 'state checksum does not match (the state is damaged)'
  if (!isText(v.pluginVersion) || !isText(v.platform)) return 'state version or platform is invalid'
  return null
}

function slotProblem(v: Record<string, unknown>): string | null {
  if (!isMusicId(v.id)) return 'slot id is invalid'
  const r = refProblem(v.plugin)
  if (r) return r
  if (typeof v.bypass !== 'boolean') return 'bypass is not true or false'
  if (!isFiniteNum(v.mix, 0, 1)) return 'dry/wet is not between 0 and 1'
  if (v.applyAnyway !== undefined && typeof v.applyAnyway !== 'boolean') return 'applyAnyway is not true or false'
  if (v.state !== undefined) {
    const b = blobProblem(v.state)
    if (b) return b
  }
  if (v.previous !== undefined) {
    if (!isObj(v.previous)) return 'previous plugin is not an object'
    const p = refProblem(v.previous.plugin)
    if (p) return `previous ${p}`
    if (v.previous.state !== undefined) {
      const b = blobProblem(v.previous.state)
      if (b) return `previous ${b}`
    }
  }
  return null
}

const CORRUPT_NOTICE = 'This plugin slot could not be read. It is kept unchanged and passes audio through.'

/** One slot, as stored. Never throws. */
export function readSlot(raw: unknown): SlotRead {
  if (!isObj(raw)) return { status: 'corrupt', raw, reason: 'slot is not an object', notice: CORRUPT_NOTICE }
  if (typeof raw.v === 'number' && Number.isSafeInteger(raw.v) && raw.v > PLUGIN_SLOT_VERSION)
    return { status: 'newer', raw, notice: 'This plugin slot was saved by a newer version. It is kept unchanged and passes audio through.' }
  if (raw.v !== PLUGIN_SLOT_VERSION) return { status: 'corrupt', raw, reason: 'slot version is invalid', notice: CORRUPT_NOTICE }
  const p = slotProblem(raw)
  if (p) return { status: 'corrupt', raw, reason: p, notice: `${CORRUPT_NOTICE} (${p})` }
  return { status: 'ok', slot: raw as PluginSlot, raw }
}

export type ChainRead =
  | { status: 'ok'; slots: SlotRead[] }
  | { status: 'corrupt'; reason: string; notice: string }

/**
 * A chain (`track.pluginSlots` / `master.pluginSlots`). Absent = empty. Only a chain that is not an array or is
 * over the cap is corrupt as a whole (then every plugin in it is passed through); one bad slot never affects others.
 */
export function readChain(raw: unknown): ChainRead {
  if (raw === undefined) return { status: 'ok', slots: [] }
  if (!Array.isArray(raw)) return { status: 'corrupt', reason: 'plugin slots are not a list', notice: 'The plugin slots of this track could not be read. They are kept unchanged and audio passes through.' }
  if (raw.length > PLUGIN_STATE_CAPS.slotsPerChain) return { status: 'corrupt', reason: 'too many plugin slots', notice: 'This track has more plugin slots than allowed. They are kept unchanged and audio passes through.' }
  return { status: 'ok', slots: raw.map(readSlot) }
}

/** Decoded state bytes in a music section (current + previous blobs), counted from the declared sizes of valid slots. */
export function sectionStateBytes(section: unknown): number {
  if (!isObj(section)) return 0
  const chains: unknown[] = []
  if (Array.isArray(section.tracks)) for (const t of section.tracks) if (isObj(t)) chains.push(t.pluginSlots)
  if (isObj(section.master)) chains.push(section.master.pluginSlots)
  let total = 0
  for (const c of chains) {
    const r = readChain(c)
    if (r.status !== 'ok') continue
    for (const s of r.slots) if (s.status === 'ok') total += (s.slot.state?.bytes ?? 0) + (s.slot.previous?.state?.bytes ?? 0)
  }
  return total
}

// ---- status against the installed plugins ----

export type SlotStatus = 'ok' | 'missing' | 'version-differs' | 'corrupt' | 'newer'

export interface SlotView {
  status: SlotStatus
  /** What the engine does: run the plugin, or pass audio through (bypass) without starting a host. */
  engine: 'host' | 'pass-through'
  /** Hand the saved state to the host on load. */
  restoreState: boolean
  notice: string | null
}

export const PLATFORM_DEFAULT = 'win32-x64'

/**
 * How a slot behaves on load. `installed` = the scan cache's plugin descriptions (not quarantined).
 * Missing / corrupt / newer: pass-through, never a host, slot kept. A state from another version/platform is
 * not applied unless `applyAnyway` (the plugin still runs, with its defaults).
 */
export function slotView(r: SlotRead, installed: readonly PluginDescription[], platform = PLATFORM_DEFAULT): SlotView {
  if (r.status === 'corrupt') return { status: 'corrupt', engine: 'pass-through', restoreState: false, notice: r.notice }
  if (r.status === 'newer') return { status: 'newer', engine: 'pass-through', restoreState: false, notice: r.notice }
  const s = r.slot
  const found = installed.find((p) => p.uid === s.plugin.uid && p.category === s.plugin.category)
  if (!found) return { status: 'missing', engine: 'pass-through', restoreState: false, notice: `Missing plugin: ${s.plugin.name}${s.plugin.vendor ? ` (${s.plugin.vendor})` : ''}. Audio passes through; the slot and its settings are kept. Relink it to a replacement plugin or install the plugin.` }
  if (s.state && (s.state.pluginVersion !== found.version || s.state.platform !== platform) && !s.applyAnyway)
    return {
      status: 'version-differs',
      engine: 'host',
      restoreState: false,
      notice: `${s.plugin.name}: the saved settings come from ${s.state.pluginVersion !== found.version ? `version ${s.state.pluginVersion || 'unknown'} (installed: ${found.version || 'unknown'})` : `another system (${s.state.platform})`}. They are kept but not applied. Choose "Apply saved settings" to use them.`,
    }
  return { status: 'ok', engine: 'host', restoreState: s.state !== undefined, notice: null }
}

/** Shown when the host could not apply a state: runtime only, the blob stays in the project. */
// lower-case start: main shows it as "<Name>: the saved settings ..." like the version-differs notice (UIREVIEW-DAW-E4a L2)
export const STATE_NOT_RESTORED_NOTICE = 'the saved settings of this plugin could not be restored. They are kept in the project; the plugin runs with its defaults.'

// ---- edits (pure; each returns a new slot, unknown keys kept) ----

export function refOf(d: PluginDescription): PluginRef {
  return { format: 'VST3', uid: d.uid, name: d.name, vendor: d.vendor, version: d.version, category: d.category }
}

export function newSlot(id: string, d: PluginDescription): PluginSlot {
  return { v: PLUGIN_SLOT_VERSION, id, plugin: refOf(d), bypass: false, mix: 1 }
}

/** A blob from the host's saved state bytes. Throws when over the cap (the caller keeps the old blob). */
export function makeBlob(bytes: Uint8Array, pluginVersion: string, platform = PLATFORM_DEFAULT): PluginStateBlob {
  if (bytes.length > PLUGIN_STATE_CAPS.stateBytes) throw new Error('The plugin state is larger than 16 MB and was not saved.')
  return { v: PLUGIN_STATE_VERSION, encoding: 'base64', data: encodeBase64(bytes), bytes: bytes.length, crc32: crc32(bytes), pluginVersion, platform }
}

/** Store the host's state; clears `applyAnyway` (the state now matches the running plugin). */
export function withState(slot: PluginSlot, blob: PluginStateBlob): PluginSlot {
  const next: PluginSlot = { ...slot, state: blob }
  delete next.applyAnyway
  return next
}

export function decodeState(slot: PluginSlot): Uint8Array | null {
  return slot.state && blobProblem(slot.state) === null ? decodeBase64(slot.state.data) : null
}

/** Candidates to relink a missing slot to: same id first, then same name + vendor, then same name; same category only. */
export function relinkCandidates(slot: PluginSlot, installed: readonly PluginDescription[]): PluginDescription[] {
  const name = slot.plugin.name.toLowerCase()
  const vendor = slot.plugin.vendor.toLowerCase()
  const rank = (p: PluginDescription): number =>
    p.uid === slot.plugin.uid ? 0 : p.name.toLowerCase() === name && p.vendor.toLowerCase() === vendor ? 1 : p.name.toLowerCase() === name ? 2 : vendor && p.vendor.toLowerCase() === vendor ? 3 : 9
  return installed.filter((p) => p.category === slot.plugin.category && rank(p) < 9).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}

/**
 * Point the slot at `d`. The same plugin id keeps the state (it is the same plugin, e.g. moved or updated).
 * Another plugin: the old reference + blob go to `previous` (an older `previous` is kept unless replaced by a
 * newer relink), and the slot starts without state. Never drops a blob silently: if `previous` already holds a
 * blob and the current slot has one too, the relink is refused until the user discards `previous`.
 */
export function relinkSlot(slot: PluginSlot, d: PluginDescription): { ok: true; slot: PluginSlot } | { ok: false; reason: string } {
  if (d.category !== slot.plugin.category) return { ok: false, reason: `A ${slot.plugin.category} slot needs a ${slot.plugin.category} plugin.` }
  if (d.uid === slot.plugin.uid) return { ok: true, slot: { ...slot, plugin: { ...slot.plugin, ...refOf(d) } } }
  if (slot.previous?.state && slot.state) return { ok: false, reason: 'This slot still keeps the settings of an earlier plugin. Discard them first.' }
  const previous: PluginSlotPrevious = slot.state ? { plugin: slot.plugin, state: slot.state } : slot.previous ?? { plugin: slot.plugin }
  const next: PluginSlot = { ...slot, plugin: refOf(d), previous }
  delete next.state
  delete next.applyAnyway
  return { ok: true, slot: next }
}

export function discardPrevious(slot: PluginSlot): PluginSlot {
  const next = { ...slot }
  delete next.previous
  return next
}

export function setApplyAnyway(slot: PluginSlot, on: boolean): PluginSlot {
  const next = { ...slot }
  if (on) next.applyAnyway = true
  else delete next.applyAnyway
  return next
}

/**
 * DAW-E4a save refresh: the chain's slot list with fresh blobs from the running plugins (`fresh`: slot id -> bytes +
 * installed version). Only readable slots named in `fresh` change; a slot whose stored blob already has the same bytes
 * (CRC + size) is left as is; corrupt/newer entries and unknown keys are kept byte for byte. Returns null when nothing
 * changed (no command needed). A state over the cap is skipped (the old blob is kept).
 */
export function refreshChainStates(raw: unknown, fresh: ReadonlyMap<string, { bytes: Uint8Array; pluginVersion: string }>, platform = PLATFORM_DEFAULT): unknown[] | null {
  const c = readChain(raw)
  if (c.status !== 'ok' || !Array.isArray(raw)) return null
  let changed = false
  const next = raw.map((x, i) => {
    const r = c.slots[i]
    if (!r || r.status !== 'ok') return x
    const f = fresh.get(r.slot.id)
    if (!f || f.bytes.length > PLUGIN_STATE_CAPS.stateBytes) return x
    const sum = crc32(f.bytes)
    const old = r.slot.state
    if (old && old.crc32 === sum && old.bytes === f.bytes.length && old.pluginVersion === f.pluginVersion && old.platform === platform) return x
    changed = true
    return withState(r.slot, makeBlob(f.bytes, f.pluginVersion, platform))
  })
  return changed ? next : null
}

/** Undo-free label of the save refresh (DAW-E4a2). */
export const SAVE_PLUGIN_SETTINGS = 'Save plugin settings'

const isObj2 = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** True when the section has at least one plugin slot (otherwise a save never asks main for plugin settings). */
export function sectionHasPluginSlots(section: unknown): boolean {
  if (!isObj2(section)) return false
  if (Array.isArray(section.tracks) && section.tracks.some((t) => isObj2(t) && Array.isArray(t.pluginSlots) && t.pluginSlots.length > 0)) return true
  return isObj2(section.master) && Array.isArray(section.master.pluginSlots) && section.master.pluginSlots.length > 0
}

/**
 * DAW-E4a2 save refresh: the `setPluginSlots` payloads (one per changed chain) from main's `plugins:captureStates` reply
 * (`{ ok, items: { chain, slotId, ok, data(base64) | message, pluginVersion }[] }`). Slots main did not read (failed,
 * version-differs, restore refused, missing) are not in `items` or have `ok: false`: they keep their blob. Unchanged
 * bytes give no payload. A malformed reply or item is ignored (the old blobs stay). Chain "@master" = the master.
 */
export function saveRefreshCommands(section: unknown, reply: unknown, platform = PLATFORM_DEFAULT): { target: string; slots: unknown[] }[] {
  if (!isObj2(section) || !isObj2(reply) || reply.ok !== true || !Array.isArray(reply.items)) return []
  const byChain = new Map<string, Map<string, { bytes: Uint8Array; pluginVersion: string }>>()
  for (const it of reply.items) {
    if (!isObj2(it) || it.ok !== true || typeof it.chain !== 'string' || typeof it.slotId !== 'string' || typeof it.data !== 'string' || typeof it.pluginVersion !== 'string') continue
    if (it.pluginVersion.length > PLUGIN_STATE_CAPS.text) continue
    let bytes: Uint8Array
    try { bytes = decodeBase64(it.data) } catch { continue }
    const m = byChain.get(it.chain) ?? new Map<string, { bytes: Uint8Array; pluginVersion: string }>()
    m.set(it.slotId, { bytes, pluginVersion: it.pluginVersion })
    byChain.set(it.chain, m)
  }
  const out: { target: string; slots: unknown[] }[] = []
  for (const [chain, fresh] of byChain) {
    let raw: unknown
    if (chain === '@master') raw = isObj2(section.master) ? section.master.pluginSlots : undefined
    else {
      const t = Array.isArray(section.tracks) ? section.tracks.find((x) => isObj2(x) && x.id === chain) : undefined
      if (!isObj2(t)) continue
      raw = t.pluginSlots
    }
    const next = refreshChainStates(raw, fresh, platform)
    if (next) out.push({ target: chain, slots: next })
  }
  return out
}

/**
 * Checks a new chain against the stored one: every entry must be a valid slot, or an UNCHANGED copy of a stored
 * entry that is corrupt/newer (those are carried byte for byte, never edited). Ids are unique; cap applies.
 */
export function chainEditProblem(next: unknown, stored: unknown): string | null {
  if (!Array.isArray(next)) return 'plugin slots must be a list'
  if (next.length > PLUGIN_STATE_CAPS.slotsPerChain) return `at most ${PLUGIN_STATE_CAPS.slotsPerChain} plugin slots`
  const kept = new Set<string>()
  const prev = readChain(stored)
  if (prev.status !== 'ok') return 'the plugin slots of this chain are damaged; they are kept unchanged and cannot be edited'
  for (const s of prev.slots) if (s.status !== 'ok') kept.add(JSON.stringify(s.raw))
  const ids = new Set<string>()
  for (const x of next) {
    const r = readSlot(x)
    if (r.status !== 'ok') {
      if (!kept.has(JSON.stringify(x))) return r.status === 'corrupt' ? `plugin slot: ${r.reason}` : 'plugin slot from a newer version cannot be added'
      continue
    }
    if (ids.has(r.slot.id)) return `duplicate plugin slot id ${r.slot.id}`
    ids.add(r.slot.id)
  }
  return null
}
