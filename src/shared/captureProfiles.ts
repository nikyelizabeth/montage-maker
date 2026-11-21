/**
 * Capture profiles (CAP-profiles / CP-9). Pure and Electron-free.
 *
 * A profile is a saved setup for source preference, quality/encoder, audio tracks, cursor, hotkeys and destination.
 * It never stores an OS capture grant, a Private Browsing URL, or live session state. Applying a profile loads the
 * setup into the UI only — recording still needs an explicit user Start (and a fresh OS grant).
 *
 * Built-ins are code, not stored. Custom profiles live in the per-user-profile store (`captureprofiles.json` /
 * `.enc`); main seals that file when the user profile is encrypted (see `src/main/captureProfileStore.ts`).
 */

import type { CaptureSourceKind } from './capture'

export const CAPTURE_PROFILES_FORMAT = 'montage-capture-profiles' as const
export const CAPTURE_PROFILES_VERSION = 1 as const
export const CAPTURE_PROFILES_NEWER_MESSAGE =
  'These capture profiles were made with a newer version of Montage Mirage and cannot be used here.'

export const CAPTURE_PROFILE_CAPS = {
  custom: 48,
  name: 40,
  id: 40,
  audioTracks: 8,
  hotkey: 40,
  labelHint: 80,
  storeBytes: 256 * 1024
} as const

/** Built-in template ids (stable; never reused for custom). */
export type CaptureProfileTemplateId = 'tutorial' | 'gameplay' | 'stream-archive' | 'meeting'

export type CaptureCursorPref = 'show' | 'hide' | 'highlight'
export type CaptureDestinationPref = 'library' | 'project'
export type CaptureEncoderPref = 'auto' | 'software' | 'hardware'
export type CaptureAudioRole = 'system' | 'mic' | 'mixed' | 'custom'

/** Source preference only — never a grant. The person must pick/confirm the source again before Start. */
export interface CaptureSourcePref {
  kind: CaptureSourceKind
  /** Optional remembered label for the picker; never used as authorization. */
  labelHint?: string
}

export interface CaptureQualityPref {
  width?: number
  height?: number
  fps?: number
  encoder?: CaptureEncoderPref
}

export interface CaptureAudioTrackPref {
  id: string
  role: CaptureAudioRole
  enabled: boolean
  label?: string
}

export interface CaptureHotkeyPref {
  /** Accelerator string (e.g. "Mod+Shift+R"); empty/absent = unbound. Never starts capture by itself. */
  startStop?: string
  pause?: string
}

export interface CaptureProfile {
  id: string
  name: string
  /** Built-ins are code; customs are stored. */
  builtin: boolean
  templateId?: CaptureProfileTemplateId
  source: CaptureSourcePref
  quality: CaptureQualityPref
  audioTracks: CaptureAudioTrackPref[]
  cursor: CaptureCursorPref
  hotkeys: CaptureHotkeyPref
  destination: CaptureDestinationPref
  updatedAtMs: number
  /** Unknown supported fields preserved on round-trip. */
  [k: string]: unknown
}

export interface CaptureProfileStore {
  format: typeof CAPTURE_PROFILES_FORMAT
  version: typeof CAPTURE_PROFILES_VERSION
  /** Custom profiles only (builtins are merged at list time). */
  profiles: CaptureProfile[]
  /** Last applied / selected custom or builtin id; null = none. */
  activeId: string | null
}

/** What apply returns: UI setup only. `startsCapture` is always false. */
export interface CaptureProfileApply {
  ok: true
  profile: CaptureProfile
  /** Always false — applying never records. */
  startsCapture: false
  /** Shown when the remembered source must be re-chosen. */
  notice: string | null
  settings: {
    source: CaptureSourcePref
    quality: CaptureQualityPref
    audioTracks: CaptureAudioTrackPref[]
    cursor: CaptureCursorPref
    hotkeys: CaptureHotkeyPref
    destination: CaptureDestinationPref
  }
}

export type CaptureProfileApplyResult = CaptureProfileApply | { ok: false; error: string }

const CURSORS = new Set<CaptureCursorPref>(['show', 'hide', 'highlight'])
const DESTINATIONS = new Set<CaptureDestinationPref>(['library', 'project'])
const ENCODERS = new Set<CaptureEncoderPref>(['auto', 'software', 'hardware'])
const AUDIO_ROLES = new Set<CaptureAudioRole>(['system', 'mic', 'mixed', 'custom'])
const SOURCE_KINDS = new Set<CaptureSourceKind>(['monitor', 'window', 'region', 'game', 'null'])
const TEMPLATE_IDS = new Set<CaptureProfileTemplateId>(['tutorial', 'gameplay', 'stream-archive', 'meeting'])

const ID_RE = /^[A-Za-z0-9_-]{1,40}$/
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype'])

const cleanName = (v: unknown): string => {
  if (typeof v !== 'string') return ''
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CAPTURE_PROFILE_CAPS.name).trim()
}

const cleanHint = (v: unknown): string => {
  if (typeof v !== 'string') return ''
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CAPTURE_PROFILE_CAPS.labelHint).trim()
}

const cleanHotkey = (v: unknown): string => {
  if (typeof v !== 'string') return ''
  return v.trim().slice(0, CAPTURE_PROFILE_CAPS.hotkey)
}

const finitePos = (n: unknown, lo: number, hi: number): number | undefined => {
  if (typeof n !== 'number' || !Number.isFinite(n)) return undefined
  const v = Math.round(n)
  if (v < lo || v > hi) return undefined
  return v
}

function parseSource(v: unknown): CaptureSourcePref {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const kind = typeof o['kind'] === 'string' && SOURCE_KINDS.has(o['kind'] as CaptureSourceKind) ? (o['kind'] as CaptureSourceKind) : 'monitor'
  const labelHint = cleanHint(o['labelHint'])
  // Drop any grant / url / path fields by construction — only kind + optional labelHint leave this function.
  return labelHint ? { kind, labelHint } : { kind }
}

function parseQuality(v: unknown): CaptureQualityPref {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const out: CaptureQualityPref = {}
  const w = finitePos(o['width'], 160, 7680)
  const h = finitePos(o['height'], 120, 4320)
  const fps = finitePos(o['fps'], 1, 240)
  if (w) out.width = w
  if (h) out.height = h
  if (fps) out.fps = fps
  if (typeof o['encoder'] === 'string' && ENCODERS.has(o['encoder'] as CaptureEncoderPref)) out.encoder = o['encoder'] as CaptureEncoderPref
  return out
}

function parseAudioTracks(v: unknown): CaptureAudioTrackPref[] {
  if (!Array.isArray(v)) return []
  const out: CaptureAudioTrackPref[] = []
  for (const e of v) {
    const o = (e && typeof e === 'object' ? e : {}) as Record<string, unknown>
    const id = typeof o['id'] === 'string' && ID_RE.test(o['id']) ? o['id'] : ''
    const role = typeof o['role'] === 'string' && AUDIO_ROLES.has(o['role'] as CaptureAudioRole) ? (o['role'] as CaptureAudioRole) : null
    if (!id || !role || out.some((t) => t.id === id)) continue
    const label = cleanName(o['label'])
    out.push({
      id,
      role,
      enabled: o['enabled'] !== false,
      ...(label ? { label } : {})
    })
    if (out.length >= CAPTURE_PROFILE_CAPS.audioTracks) break
  }
  return out
}

function parseHotkeys(v: unknown): CaptureHotkeyPref {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const startStop = cleanHotkey(o['startStop'])
  const pause = cleanHotkey(o['pause'])
  const out: CaptureHotkeyPref = {}
  if (startStop) out.startStop = startStop
  if (pause) out.pause = pause
  return out
}

function parseOneProfile(raw: unknown, allowBuiltin: boolean): CaptureProfile | null {
  if (!raw || typeof raw !== 'object') return null
  for (const k of Object.keys(raw as object)) if (UNSAFE.has(k)) return null
  const o = raw as Record<string, unknown>
  const name = cleanName(o['name'])
  const id = typeof o['id'] === 'string' && ID_RE.test(o['id']) ? o['id'] : ''
  if (!name || !id) return null
  const builtin = o['builtin'] === true
  if (builtin && !allowBuiltin) return null
  if (!builtin && isBuiltinId(id)) return null
  const templateId =
    typeof o['templateId'] === 'string' && TEMPLATE_IDS.has(o['templateId'] as CaptureProfileTemplateId)
      ? (o['templateId'] as CaptureProfileTemplateId)
      : undefined
  if (builtin && !templateId) return null
  const cursor = typeof o['cursor'] === 'string' && CURSORS.has(o['cursor'] as CaptureCursorPref) ? (o['cursor'] as CaptureCursorPref) : 'show'
  const destination =
    typeof o['destination'] === 'string' && DESTINATIONS.has(o['destination'] as CaptureDestinationPref)
      ? (o['destination'] as CaptureDestinationPref)
      : 'library'
  const updatedAtMs = typeof o['updatedAtMs'] === 'number' && Number.isFinite(o['updatedAtMs']) ? Math.max(0, Math.round(o['updatedAtMs'])) : 0
  const known = new Set([
    'id',
    'name',
    'builtin',
    'templateId',
    'source',
    'quality',
    'audioTracks',
    'cursor',
    'hotkeys',
    'destination',
    'updatedAtMs'
  ])
  const extra: Record<string, unknown> = {}
  for (const [k, val] of Object.entries(o)) {
    if (known.has(k) || UNSAFE.has(k)) continue
    extra[k] = val
  }
  return {
    id,
    name,
    builtin,
    ...(templateId ? { templateId } : {}),
    source: parseSource(o['source']),
    quality: parseQuality(o['quality']),
    audioTracks: parseAudioTracks(o['audioTracks']),
    cursor,
    hotkeys: parseHotkeys(o['hotkeys']),
    destination,
    updatedAtMs,
    ...extra
  }
}

const tracks = (...rows: Array<[string, CaptureAudioRole, string?]>): CaptureAudioTrackPref[] =>
  rows.map(([id, role, label]) => ({ id, role, enabled: true, ...(label ? { label } : {}) }))

/** Built-in setups (CP-9). Not persisted; listed with customs via `listCaptureProfiles`. */
export const BUILTIN_CAPTURE_PROFILES: readonly CaptureProfile[] = Object.freeze([
  {
    id: 'builtin-tutorial',
    name: 'Tutorial',
    builtin: true,
    templateId: 'tutorial',
    source: { kind: 'window', labelHint: 'Tutorial window' },
    quality: { width: 1920, height: 1080, fps: 30, encoder: 'auto' },
    audioTracks: tracks(['mic', 'mic', 'Microphone'], ['system', 'system', 'System']),
    cursor: 'highlight',
    hotkeys: { startStop: 'Mod+Shift+R' },
    destination: 'library',
    updatedAtMs: 0
  },
  {
    id: 'builtin-gameplay',
    name: 'Gameplay',
    builtin: true,
    templateId: 'gameplay',
    source: { kind: 'game', labelHint: 'Game' },
    quality: { width: 1920, height: 1080, fps: 60, encoder: 'hardware' },
    audioTracks: tracks(['system', 'system', 'Game audio']),
    cursor: 'hide',
    hotkeys: { startStop: 'Mod+Shift+R', pause: 'Mod+Shift+P' },
    destination: 'library',
    updatedAtMs: 0
  },
  {
    id: 'builtin-stream-archive',
    name: 'Stream archive',
    builtin: true,
    templateId: 'stream-archive',
    source: { kind: 'monitor', labelHint: 'Stream display' },
    quality: { width: 1920, height: 1080, fps: 30, encoder: 'auto' },
    audioTracks: tracks(['system', 'system', 'Stream'], ['mic', 'mic', 'Commentary']),
    cursor: 'show',
    hotkeys: { startStop: 'Mod+Shift+R' },
    destination: 'library',
    updatedAtMs: 0
  },
  {
    id: 'builtin-meeting',
    name: 'Meeting',
    builtin: true,
    templateId: 'meeting',
    source: { kind: 'window', labelHint: 'Meeting window' },
    quality: { width: 1280, height: 720, fps: 24, encoder: 'software' },
    audioTracks: tracks(['mic', 'mic', 'Voice'], ['system', 'system', 'Meeting audio']),
    cursor: 'show',
    hotkeys: {},
    destination: 'library',
    updatedAtMs: 0
  }
])

export const isBuiltinId = (id: string): boolean => BUILTIN_CAPTURE_PROFILES.some((p) => p.id === id)

export const emptyCaptureProfileStore = (): CaptureProfileStore => ({
  format: CAPTURE_PROFILES_FORMAT,
  version: CAPTURE_PROFILES_VERSION,
  profiles: [],
  activeId: null
})

/**
 * Defensive parse of the on-disk store. Newer version → null (caller keeps the file). Unknown fields on each
 * custom profile are retained. Grant/URL-like keys on sources are dropped by `parseSource`.
 */
export function parseCaptureProfileStore(raw: unknown): CaptureProfileStore | null {
  if (!raw || typeof raw !== 'object') return null
  for (const k of Object.keys(raw as object)) if (UNSAFE.has(k)) return null
  const o = raw as Record<string, unknown>
  if (o['format'] !== CAPTURE_PROFILES_FORMAT) return null
  if (typeof o['version'] !== 'number' || !Number.isFinite(o['version'])) return null
  if (o['version'] > CAPTURE_PROFILES_VERSION) return null
  if (o['version'] < 1) return null
  const profiles: CaptureProfile[] = []
  if (Array.isArray(o['profiles'])) {
    for (const e of o['profiles']) {
      const p = parseOneProfile(e, false)
      if (!p || p.builtin || profiles.some((x) => x.id === p.id)) continue
      profiles.push(p)
      if (profiles.length >= CAPTURE_PROFILE_CAPS.custom) break
    }
  }
  let activeId: string | null = null
  if (typeof o['activeId'] === 'string' && (isBuiltinId(o['activeId']) || profiles.some((p) => p.id === o['activeId']))) {
    activeId = o['activeId']
  }
  return { format: CAPTURE_PROFILES_FORMAT, version: CAPTURE_PROFILES_VERSION, profiles, activeId }
}

/** Built-ins first, then customs (Quick/Standard/Pro never hide saved customs). */
export function listCaptureProfiles(store: CaptureProfileStore): CaptureProfile[] {
  return [...BUILTIN_CAPTURE_PROFILES, ...store.profiles]
}

export function findCaptureProfile(store: CaptureProfileStore, id: string): CaptureProfile | null {
  return listCaptureProfiles(store).find((p) => p.id === id) ?? null
}

/**
 * Apply a profile to the capture UI. Never starts recording, never mutates a live CaptureSession, never invents a grant.
 * A missing/stale source preference yields a reselect notice; Start remains a separate explicit action.
 */
export function applyCaptureProfile(store: CaptureProfileStore, id: string): CaptureProfileApplyResult {
  const profile = findCaptureProfile(store, id)
  if (!profile) return { ok: false, error: 'That capture profile was not found.' }
  const notice = profile.source.labelHint
    ? `Choose “${profile.source.labelHint}” (or another ${profile.source.kind} source) before you start recording.`
    : `Choose a ${profile.source.kind} source before you start recording.`
  return {
    ok: true,
    profile,
    startsCapture: false,
    notice,
    settings: {
      source: { ...profile.source },
      quality: { ...profile.quality },
      audioTracks: profile.audioTracks.map((t) => ({ ...t })),
      cursor: profile.cursor,
      hotkeys: { ...profile.hotkeys },
      destination: profile.destination
    }
  }
}

export interface CaptureProfileInput {
  id: string
  name: string
  source: CaptureSourcePref
  quality: CaptureQualityPref
  audioTracks: CaptureAudioTrackPref[]
  cursor: CaptureCursorPref
  hotkeys: CaptureHotkeyPref
  destination: CaptureDestinationPref
  updatedAtMs?: number
}

/** Create or replace a custom profile. Built-in ids are refused. */
export function upsertCaptureProfile(
  store: CaptureProfileStore,
  input: CaptureProfileInput,
  now = Date.now()
): { ok: true; store: CaptureProfileStore } | { ok: false; error: string } {
  const name = cleanName(input.name)
  const id = typeof input.id === 'string' && ID_RE.test(input.id) ? input.id : ''
  if (!name) return { ok: false, error: 'Give the profile a name.' }
  if (!id) return { ok: false, error: 'The profile id is not valid.' }
  if (isBuiltinId(id)) return { ok: false, error: 'Built-in profiles cannot be overwritten.' }
  const cursor: CaptureCursorPref = CURSORS.has(input.cursor) ? input.cursor : 'show'
  const destination: CaptureDestinationPref = DESTINATIONS.has(input.destination) ? input.destination : 'library'
  const next: CaptureProfile = {
    id,
    name,
    builtin: false,
    source: parseSource(input.source),
    quality: parseQuality(input.quality),
    audioTracks: parseAudioTracks(input.audioTracks),
    cursor,
    hotkeys: parseHotkeys(input.hotkeys),
    destination,
    updatedAtMs: typeof input.updatedAtMs === 'number' && Number.isFinite(input.updatedAtMs) ? Math.round(input.updatedAtMs) : now
  }
  const others = store.profiles.filter((p) => p.id !== id)
  if (others.length >= CAPTURE_PROFILE_CAPS.custom && !store.profiles.some((p) => p.id === id)) {
    return { ok: false, error: `You can save up to ${CAPTURE_PROFILE_CAPS.custom} custom capture profiles.` }
  }
  return { ok: true, store: { ...store, profiles: [...others, next], activeId: id } }
}

export function removeCaptureProfile(store: CaptureProfileStore, id: string): CaptureProfileStore {
  if (isBuiltinId(id)) return store
  const profiles = store.profiles.filter((p) => p.id !== id)
  const activeId = store.activeId === id ? null : store.activeId
  return { ...store, profiles, activeId }
}

export function setActiveCaptureProfile(store: CaptureProfileStore, id: string | null): CaptureProfileStore {
  if (id === null) return { ...store, activeId: null }
  if (!findCaptureProfile(store, id)) return store
  return { ...store, activeId: id }
}

/** True when serialized JSON would retain grant or Private Browsing identity fields (used by tests). */
export function profileJsonLeaksGrant(text: string): boolean {
  return /"grant"\s*:/i.test(text) || /"privateBrowsing"/i.test(text)
}
