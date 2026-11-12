/**
 * DAW-E4: user presets for hosted plugins, kept per profile (`pluginpresets.json` / `.enc`, see src/main/pluginPresets.ts).
 * Never stored in a project. Pure: validation, caps and edits only.
 *
 * Protected projects: a preset taken from a protected project's plugin would leave the protected envelope, so it is
 * only allowed while the profile's own encryption is on (no plaintext copy of protected content on disk).
 */
import { isMusicId, isObj } from '../music/check'
import { blobProblem, type PluginStateBlob } from './pluginState'

export const PRESET_STORE_VERSION = 1
export const PRESET_CAPS = { presets: 2000, nameLength: 100, totalBytes: 64 * 1024 * 1024 } as const

export interface PluginPreset {
  id: string
  /** Plugin id (VST3 class uid) the preset belongs to. */
  uid: string
  name: string
  state: PluginStateBlob
  savedAt: string
  [unknown: string]: unknown
}

export interface PresetStore {
  version: number
  presets: PluginPreset[]
  [unknown: string]: unknown
}

export const emptyPresetStore = (): PresetStore => ({ version: PRESET_STORE_VERSION, presets: [] })

const UID_RE = /^[A-Za-z0-9:._-]{1,64}$/
// eslint-disable-next-line no-control-regex
const BAD_TEXT = /[\u0000-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/

export function presetName(v: unknown): string | null {
  if (typeof v !== 'string' || BAD_TEXT.test(v)) return null
  const t = v.trim()
  return t.length > 0 && t.length <= PRESET_CAPS.nameLength ? t : null
}

function presetProblem(p: unknown): string | null {
  if (!isObj(p)) return 'preset is not an object'
  if (!isMusicId(p.id)) return 'preset id is invalid'
  if (typeof p.uid !== 'string' || !UID_RE.test(p.uid)) return 'plugin id is invalid'
  if (presetName(p.name) !== p.name) return 'preset name is invalid'
  if (typeof p.savedAt !== 'string' || p.savedAt.length > 40) return 'preset date is invalid'
  return blobProblem(p.state)
}

/** The store, or null when it is not a valid version-1 store (the caller keeps the file and starts empty). */
export function parsePresetStore(raw: unknown): PresetStore | null {
  if (!isObj(raw) || raw.version !== PRESET_STORE_VERSION || !Array.isArray(raw.presets) || raw.presets.length > PRESET_CAPS.presets) return null
  const ids = new Set<string>()
  let bytes = 0
  for (const p of raw.presets) {
    if (presetProblem(p) !== null) return null
    const x = p as PluginPreset
    if (ids.has(x.id)) return null
    ids.add(x.id)
    bytes += x.state.bytes
  }
  if (bytes > PRESET_CAPS.totalBytes) return null
  return raw as PresetStore
}

export function presetsFor(store: PresetStore, uid: string): PluginPreset[] {
  return store.presets.filter((p) => p.uid === uid).sort((a, b) => a.name.localeCompare(b.name))
}

export type PresetEdit = { ok: true; store: PresetStore } | { ok: false; reason: string }

/** Adds or replaces (same plugin + same name) a preset. */
export function savePreset(store: PresetStore, p: PluginPreset): PresetEdit {
  const name = presetName(p.name)
  if (!name) return { ok: false, reason: `A preset name needs 1 to ${PRESET_CAPS.nameLength} characters.` }
  const preset = { ...p, name }
  const problem = presetProblem(preset)
  if (problem) return { ok: false, reason: problem }
  const rest = store.presets.filter((x) => !(x.uid === p.uid && x.name.toLowerCase() === name.toLowerCase()) && x.id !== p.id)
  if (rest.length >= PRESET_CAPS.presets) return { ok: false, reason: `At most ${PRESET_CAPS.presets} presets.` }
  const bytes = rest.reduce((n, x) => n + x.state.bytes, 0) + preset.state.bytes
  if (bytes > PRESET_CAPS.totalBytes) return { ok: false, reason: 'The presets would be larger than 64 MB.' }
  return { ok: true, store: { ...store, presets: [...rest, preset] } }
}

export function removePreset(store: PresetStore, id: string): PresetEdit {
  if (!store.presets.some((p) => p.id === id)) return { ok: false, reason: 'No such preset.' }
  return { ok: true, store: { ...store, presets: store.presets.filter((p) => p.id !== id) } }
}

/** Saving a preset from a slot of a protected project needs the profile's own encryption (no plaintext on disk). */
export function presetSaveAllowed(o: { protectedProject: boolean; profileEncrypted: boolean }): { ok: true } | { ok: false; reason: string } {
  if (o.protectedProject && !o.profileEncrypted)
    return { ok: false, reason: 'This project is protected. Turn on encryption for your profile to save its plugin settings as a preset.' }
  return { ok: true }
}
