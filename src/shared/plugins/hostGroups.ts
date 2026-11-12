/**
 * DAW-E6b plugin hosting modes (AE-1, docs/spec/2026-11-05-plugin-host-design.md section 16). Pure: no Node or Electron.
 * Main decides which plugins share a host process; the service only executes the opaque token (`hostGroup`):
 *   ''      alone: its own host process (Individual mode, "Run alone", crash/hang/quarantine history, render slots)
 *   's'     Shared: every plugin that may share (the service still never mixes sandbox containers or profiles)
 *   't:<h>' Grouped: one host per chain; h = 8 hex hash of the chain id (opaque: never a track id or name)
 * Settings live per profile in `pluginhosting.json` (encrypted like the scan cache when the profile is protected).
 */
import { validHostGroup } from './pluginSlotProtocol'

export type HostingMode = 'shared' | 'grouped' | 'individual'
export const HOSTING_MODES: readonly HostingMode[] = ['shared', 'grouped', 'individual']
/** Default: Individual, the as-built containment (DAW-E6b cp4 measurements + review: Shared/Grouped are opt-in). */
export const DEFAULT_HOSTING_MODE: HostingMode = 'individual'
export const HOSTING_FILE = 'pluginhosting.json'
/** Plugin keys kept in `alone` and `history` (oldest history entries dropped beyond it). */
export const HOSTING_MAX_KEYS = 256

/** Crashes / hangs of a hosted plugin (blamed by the service), and quarantines the user cleared to load it again. */
export interface FailureRecord { crashes: number; hangs: number; quarantines: number; last: number }
export interface HostingSettings {
  version: 1
  mode: HostingMode
  /** Plugin keys (scan record uid) the user set to "Run alone". */
  alone: string[]
  /** Crash / hang history per plugin key in this profile: such plugins are isolated automatically. */
  history: Record<string, FailureRecord>
}

export const defaultHostingSettings = (): HostingSettings => ({ version: 1, mode: DEFAULT_HOSTING_MODE, alone: [], history: {} })

/** Scan record uid as used in slot requests (8 hex - 8 hex, or other short safe ids). */
const KEY = /^[A-Za-z0-9-]{1,64}$/
export const validPluginKey = (v: unknown): v is string => typeof v === 'string' && KEY.test(v) && v !== '-'
const count = (v: unknown): number => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1e6 ? v : 0)

/** Reads stored settings defensively: unknown fields, bad keys and over-cap entries are dropped; anything broken = defaults. */
export function parseHostingSettings(raw: unknown): HostingSettings {
  const out = defaultHostingSettings()
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out
  const o = raw as Record<string, unknown>
  if (o['version'] !== 1) return out
  if (HOSTING_MODES.includes(o['mode'] as HostingMode)) out.mode = o['mode'] as HostingMode
  if (Array.isArray(o['alone'])) out.alone = [...new Set(o['alone'].filter(validPluginKey))].slice(-HOSTING_MAX_KEYS)
  const h = o['history']
  if (typeof h === 'object' && h !== null && !Array.isArray(h)) {
    const rows: [string, FailureRecord][] = []
    for (const [k, v] of Object.entries(h as Record<string, unknown>)) {
      if (!validPluginKey(k) || typeof v !== 'object' || v === null) continue
      const r = v as Record<string, unknown>
      const rec = { crashes: count(r['crashes']), hangs: count(r['hangs']), quarantines: count(r['quarantines']), last: typeof r['last'] === 'number' && Number.isFinite(r['last']) && r['last'] >= 0 ? r['last'] : 0 }
      if (rec.crashes + rec.hangs + rec.quarantines > 0) rows.push([k, rec])
    }
    rows.sort((a, b) => b[1].last - a[1].last)
    out.history = Object.fromEntries(rows.slice(0, HOSTING_MAX_KEYS))
  }
  return out
}

/** A crash or hang of a hosted plugin (service event) recorded in the profile's history; newest kept, cap enforced. */
export type FailureKind = 'crashed' | 'hung' | 'quarantined'
export function recordFailure(s: HostingSettings, key: string, kind: FailureKind, now: number): HostingSettings {
  if (!validPluginKey(key)) return s
  const old = s.history[key] ?? { crashes: 0, hangs: 0, quarantines: 0, last: 0 }
  const rec: FailureRecord = {
    crashes: old.crashes + (kind === 'crashed' ? 1 : 0), hangs: old.hangs + (kind === 'hung' ? 1 : 0),
    quarantines: old.quarantines + (kind === 'quarantined' ? 1 : 0), last: now,
  }
  return parseHostingSettings({ ...s, history: { ...s.history, [key]: rec } })
}

/** Why a plugin runs alone whatever the mode (null = it may share). */
export type AloneReason = 'user' | 'history' | 'quarantine'
export function aloneReason(s: HostingSettings, key: string, quarantined = false): AloneReason | null {
  if (s.alone.includes(key)) return 'user'
  if (quarantined) return 'quarantine'
  if (s.history[key]) return 'history'
  return null
}

/** FNV-1a (32 bit) of the chain id as 8 hex: an opaque, stable per-chain token (adding a track never renames others). */
export function chainToken(chain: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < chain.length; ++i) { h ^= chain.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return h.toString(16).padStart(8, '0')
}

/**
 * The `hostGroup` token for one live slot of `chain` (a track id or the master). Instrument and effect slots of a chain
 * share its group. Invalid input = '' (alone: the safe default).
 */
export function hostGroupFor(s: HostingSettings, key: string, chain: string, quarantined = false): string {
  if (s.mode === 'individual' || !validPluginKey(key) || aloneReason(s, key, quarantined) !== null) return ''
  const token = s.mode === 'shared' ? 's' : typeof chain === 'string' && chain.length > 0 ? `t:${chainToken(chain)}` : ''
  return validHostGroup(token) ? token : ''
}

/** Settings change from the renderer (validated): mode, one plugin's "Run alone", or clearing one plugin's history. */
export type HostingChange =
  | { kind: 'mode'; mode: HostingMode }
  | { kind: 'alone'; key: string; alone: boolean }
  | { kind: 'forget'; key: string }

export function validHostingChange(v: unknown): v is HostingChange {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false
  const o = v as Record<string, unknown>
  const keys = Object.keys(o).sort().join(',')
  if (o['kind'] === 'mode') return keys === 'kind,mode' && HOSTING_MODES.includes(o['mode'] as HostingMode)
  if (o['kind'] === 'alone') return keys === 'alone,key,kind' && validPluginKey(o['key']) && typeof o['alone'] === 'boolean'
  if (o['kind'] === 'forget') return keys === 'key,kind' && validPluginKey(o['key'])
  return false
}

export function applyHostingChange(s: HostingSettings, c: HostingChange): HostingSettings {
  if (c.kind === 'mode') return { ...s, mode: c.mode }
  if (c.kind === 'alone') return parseHostingSettings({ ...s, alone: c.alone ? [...s.alone.filter((k) => k !== c.key), c.key] : s.alone.filter((k) => k !== c.key) })
  const history = { ...s.history }
  delete history[c.key]
  return { ...s, history }
}
