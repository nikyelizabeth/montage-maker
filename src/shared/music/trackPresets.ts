/**
 * R12b: track and channel-strip presets (pure: no Node, no DOM). A preset is a named copy of one mixer track's settings:
 * a `strip` preset is the channel strip (fader, pan, polarity, trim, colour, icon, built-in inserts, hosted-plugin slots with
 * their saved state, sends and output); a `track` preset adds the track type and its instrument. Clips, notes, locks and
 * automation are never part of a preset. Presets live per profile (src/main/trackPresetStore.ts), never in a project.
 *
 * Routing is stored by NAME (the return or bus a track plays to), because track ids belong to one project. Applying finds a
 * return or bus with that name; a name that is not there is skipped and reported, never guessed.
 * Applying is ONE `batch` command, so it is one undo step; a refused step refuses the whole batch and changes nothing.
 */
import { isMusicId, isObj } from './check'
import { MASTER_OUTPUT, MIX_TRACK_TYPES, INSTRUMENT_HOST_TRACK_TYPES, type MusicCommand, type MusicInstrument, type MusicSection, type MusicTrack } from './model'
import { insertProblem, type MusicInsert } from '../audioInserts'
import { withoutKey } from './keyRouting'
import { blobProblem, readSlot } from '../plugins/pluginState'
import { presetName, presetSaveAllowed } from '../plugins/presets'

export const TRACK_PRESET_STORE_VERSION = 1
/** `totalBytes`: decoded plugin-state bytes over all presets; `inserts`/`sends`: per preset, like a track in a project. */
export const TRACK_PRESET_CAPS = { presets: 500, nameLength: 100, totalBytes: 64 * 1024 * 1024, inserts: 64, sends: 8, slots: 16 } as const

export type TrackPresetKind = 'track' | 'strip'

/** Level in dB (-96..24), pan -1..1, `to` a return or bus NAME (or "master"), `level` 0..1 linear send amount. */
export interface TrackPresetBody {
  gainDb: number
  pan: number
  invert?: boolean
  /** dB, -24..+24. */
  inputTrimDb?: number
  soloSafe?: boolean
  /** `#rrggbb`. */
  color?: string
  icon?: string
  inserts?: MusicInsert[]
  /** Hosted-plugin slots exactly as stored in a track (state blobs inside); every slot readable. */
  pluginSlots?: unknown[]
  instrument?: MusicInstrument
  sends?: Array<{ to: string; level: number; post: boolean }>
  /** "master" or the NAME of a bus / return. */
  output?: string
}

export interface TrackPreset {
  id: string
  name: string
  kind: TrackPresetKind
  /** The type of the track it was taken from (a `track` preset creates this type). */
  trackType: string
  savedAt: string
  body: TrackPresetBody
  [unknown: string]: unknown
}

export interface TrackPresetStore {
  version: number
  presets: TrackPreset[]
  [unknown: string]: unknown
}

export const emptyTrackPresetStore = (): TrackPresetStore => ({ version: TRACK_PRESET_STORE_VERSION, presets: [] })

const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const COLOR_RE = /^#[0-9a-fA-F]{6}$/

/** Why this preset is not valid, or null. Every preset is untrusted input (a file, an IPC argument). */
export function trackPresetProblem(p: unknown): string | null {
  if (!isObj(p)) return 'preset is not an object'
  if (!isMusicId(p.id)) return 'preset id is invalid'
  if (presetName(p.name) !== p.name) return 'preset name is invalid'
  if (p.kind !== 'track' && p.kind !== 'strip') return 'preset kind is invalid'
  if (typeof p.trackType !== 'string' || p.trackType.length > 32) return 'track type is invalid'
  if (typeof p.savedAt !== 'string' || p.savedAt.length > 40) return 'preset date is invalid'
  const b = p.body
  if (!isObj(b)) return 'preset settings are missing'
  return stripFieldsProblem(b) ?? bodyListsProblem(b)
}

/** The fader, pan, polarity, solo-safe, trim, colour and icon of a preset body. */
function stripFieldsProblem(b: Record<string, unknown>): string | null {
  if (!num(b.gainDb, -96, 24) || !num(b.pan, -1, 1)) return 'fader or pan is out of range'
  if (b.invert !== undefined && typeof b.invert !== 'boolean') return 'polarity is invalid'
  if (b.soloSafe !== undefined && typeof b.soloSafe !== 'boolean') return 'solo-safe is invalid'
  if (b.inputTrimDb !== undefined && !num(b.inputTrimDb, -24, 24)) return 'input trim is out of range'
  if (b.color !== undefined && (typeof b.color !== 'string' || !COLOR_RE.test(b.color))) return 'colour is invalid'
  if (b.icon !== undefined && (typeof b.icon !== 'string' || b.icon.length > 32)) return 'icon is invalid'
  return null
}

/** The effects, plugin slots, instrument, sends and output of a preset body. */
function bodyListsProblem(b: Record<string, unknown>): string | null {
  if (b.inserts !== undefined) {
    if (!Array.isArray(b.inserts) || b.inserts.length > TRACK_PRESET_CAPS.inserts) return 'too many effects'
    for (const i of b.inserts) {
      const why = insertProblem(i)
      if (why) return `effect: ${why}`
    }
  }
  if (b.pluginSlots !== undefined) {
    if (!Array.isArray(b.pluginSlots) || b.pluginSlots.length > TRACK_PRESET_CAPS.slots) return 'too many plugin slots'
    for (const s of b.pluginSlots) {
      const r = readSlot(s)
      if (r.status !== 'ok') return 'a plugin slot is not readable'
      if (r.slot.state && blobProblem(r.slot.state)) return 'plugin settings are damaged'
    }
  }
  if (b.instrument !== undefined && (!isObj(b.instrument) || typeof b.instrument.preset !== 'string')) return 'instrument is invalid'
  if (b.sends !== undefined) {
    if (!Array.isArray(b.sends) || b.sends.length > TRACK_PRESET_CAPS.sends) return 'too many sends'
    for (const s of b.sends) if (!isObj(s) || presetName(s.to) !== s.to || !num(s.level, 0, 4) || typeof s.post !== 'boolean') return 'a send is invalid'
  }
  if (b.output !== undefined && (typeof b.output !== 'string' || b.output.length > 200)) return 'output is invalid'
  return null
}

/** Decoded plugin-state bytes a preset holds. */
export const presetStateBytes = (p: TrackPreset): number =>
  (p.body.pluginSlots ?? []).reduce<number>((n, s) => {
    const r = readSlot(s)
    return n + (r.status === 'ok' ? (r.slot.state?.bytes ?? 0) : 0)
  }, 0)

/** True when the preset carries saved plugin state (such a preset needs the profile's encryption when taken from a protected project). */
export const presetHasPluginState = (p: TrackPreset): boolean => presetStateBytes(p) > 0

/** The store, or null when it is not a valid version-1 store (the caller keeps the file and starts empty). */
export function parseTrackPresetStore(raw: unknown): TrackPresetStore | null {
  if (!isObj(raw) || raw.version !== TRACK_PRESET_STORE_VERSION || !Array.isArray(raw.presets) || raw.presets.length > TRACK_PRESET_CAPS.presets) return null
  const ids = new Set<string>()
  let bytes = 0
  for (const p of raw.presets) {
    if (trackPresetProblem(p) !== null) return null
    const x = p as TrackPreset
    if (ids.has(x.id)) return null
    ids.add(x.id)
    bytes += presetStateBytes(x)
  }
  return bytes > TRACK_PRESET_CAPS.totalBytes ? null : (raw as TrackPresetStore)
}

export type TrackPresetEdit = { ok: true; store: TrackPresetStore } | { ok: false; reason: string; exists?: true }

const sameName = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

/**
 * Adds a preset. A preset with the same name and kind is NEVER replaced unless `overwrite` is true (the caller asks the user
 * first); without it the answer is `{ ok: false, exists: true }` and the store is unchanged.
 */
export function addTrackPreset(store: TrackPresetStore, p: TrackPreset, overwrite = false): TrackPresetEdit {
  const problem = trackPresetProblem(p)
  if (problem) return { ok: false, reason: problem }
  const clash = store.presets.find((x) => x.kind === p.kind && sameName(x.name, p.name))
  if (clash && !overwrite) return { ok: false, reason: `A ${p.kind === 'strip' ? 'strip' : 'track'} preset named "${clash.name}" already exists.`, exists: true }
  const rest = store.presets.filter((x) => x !== clash && x.id !== p.id)
  if (rest.length >= TRACK_PRESET_CAPS.presets) return { ok: false, reason: `At most ${TRACK_PRESET_CAPS.presets} presets.` }
  if (rest.reduce((n, x) => n + presetStateBytes(x), presetStateBytes(p)) > TRACK_PRESET_CAPS.totalBytes) return { ok: false, reason: 'The presets would be larger than 64 MB.' }
  return { ok: true, store: { ...store, presets: [...rest, p] } }
}

export function removeTrackPreset(store: TrackPresetStore, id: string): TrackPresetEdit {
  if (!store.presets.some((p) => p.id === id)) return { ok: false, reason: 'No such preset.' }
  return { ok: true, store: { ...store, presets: store.presets.filter((p) => p.id !== id) } }
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

/**
 * Takes a preset from one track. Refuses a folder (nothing to copy). A protected project's plugin settings need the profile's
 * own encryption (`presetSaveAllowed`), so no plaintext copy of protected content reaches disk.
 */
export function capturePreset(
  section: MusicSection,
  trackId: string,
  o: { id: string; name: string; kind: TrackPresetKind; savedAt: string; protectedProject: boolean; profileEncrypted: boolean }
): { ok: true; preset: TrackPreset } | { ok: false; reason: string } {
  const t = section.tracks.find((x) => x.id === trackId)
  if (!t) return { ok: false, reason: 'That track is not there.' }
  if (t.type === 'folder') return { ok: false, reason: 'A folder has no strip settings to save.' }
  const name = presetName(o.name)
  if (!name) return { ok: false, reason: `A preset name needs 1 to ${TRACK_PRESET_CAPS.nameLength} characters.` }
  const nameOf = (id: string): string | null => section.tracks.find((x) => x.id === id)?.name ?? null
  const body: TrackPresetBody = { gainDb: t.gainDb, pan: t.pan }
  if (t.invert) body.invert = true
  if (t.inputTrimDb !== undefined && t.inputTrimDb !== 0) body.inputTrimDb = t.inputTrimDb
  if (t.soloSafe !== undefined) body.soloSafe = t.soloSafe
  if (t.color) body.color = t.color
  if (t.icon) body.icon = t.icon
  if (t.inserts?.length) body.inserts = clone(t.inserts).map(withoutKey)
  const slots = t.pluginSlots
  if (Array.isArray(slots) && slots.length) body.pluginSlots = clone(slots)
  if (t.sends?.length) {
    const sends = t.sends.flatMap((s) => {
      const to = nameOf(s.to)
      return to !== null && presetName(to) === to ? [{ to, level: s.level, post: s.post }] : []
    })
    if (sends.length) body.sends = sends
  }
  if (t.output && t.output.to !== MASTER_OUTPUT) {
    const to = nameOf(t.output.to)
    if (to !== null && presetName(to) === to) body.output = to
  } else if (t.output) body.output = MASTER_OUTPUT
  if (o.kind === 'track' && t.instrument) body.instrument = clone(t.instrument)
  const preset: TrackPreset = { id: o.id, name, kind: o.kind, trackType: t.type, savedAt: o.savedAt, body }
  const problem = trackPresetProblem(preset)
  if (problem) return { ok: false, reason: problem }
  if (presetHasPluginState(preset)) {
    const allowed = presetSaveAllowed({ protectedProject: o.protectedProject, profileEncrypted: o.profileEncrypted })
    if (!allowed.ok) return allowed
  }
  return { ok: true, preset }
}

export type TrackPresetTarget = { kind: 'new'; trackId: string; name: string } | { kind: 'existing'; trackId: string }

export type PresetApplyResult = { ok: true; command: MusicCommand; skipped: string[] } | { ok: false; reason: string }

/** The track a preset is applied to: the commands that create it (new target) and its id and type, or why it cannot be used. */
function presetTarget(section: MusicSection, preset: TrackPreset, target: TrackPresetTarget): { ok: true; type: string; id: string; cmds: MusicCommand[] } | { ok: false; reason: string } {
  const cmds: MusicCommand[] = []
  if (target.kind === 'existing') {
    const t: MusicTrack | undefined = section.tracks.find((x) => x.id === target.trackId)
    if (!t) return { ok: false, reason: 'That track is not there.' }
    if (t.locked) return { ok: false, reason: `${t.name} is locked. Unlock the strip to apply a preset.` }
    return { ok: true, type: t.type, id: t.id, cmds }
  }
  const type = preset.kind === 'track' ? preset.trackType : 'audio'
  const id = target.trackId
  if (section.tracks.some((t) => t.id === id)) return { ok: false, reason: 'A track with this id exists.' }
  const name = presetName(target.name)
  if (!name) return { ok: false, reason: 'The track name is not valid.' }
  if (type === 'midi' || type === 'instrument') cmds.push({ op: 'addMidiTrack', id, name })
  else if (type === 'drum') cmds.push({ op: 'addDrumTrack', id, name })
  else if (MIX_TRACK_TYPES.includes(type) && type !== 'folder') cmds.push({ op: 'addTrack', id, name, type })
  else return { ok: false, reason: `A ${type} track cannot be created from a preset.` }
  return { ok: true, type, id, cmds }
}

/** Sends and output of a preset, matched by name to the buses and returns of this project (what has no match is listed in `skipped`). */
function routingCommands(section: MusicSection, b: TrackPresetBody, target: TrackPresetTarget, type: string, id: string, newId: () => string, cmds: MusicCommand[], skipped: string[]): void {
  const byName = (name: string, types: readonly string[]): MusicTrack | undefined => section.tracks.find((x) => x.id !== id && x.name === name && types.includes(x.type))
  if (target.kind === 'existing') for (const s of section.tracks.find((x) => x.id === id)?.sends ?? []) cmds.push({ op: 'removeSend', trackId: id, sendId: s.id })
  if (b.sends?.length) {
    if (type === 'audio' || type === 'bus') {
      for (const s of b.sends) {
        const to = byName(s.to, ['aux'])
        if (to) cmds.push({ op: 'setSend', trackId: id, send: { id: newId(), to: to.id, level: s.level, post: s.post } })
        else skipped.push(`send to "${s.to}" (no such return)`)
      }
    } else skipped.push('sends (not on this track type)')
  }
  if (b.output !== undefined && (type === 'audio' || type === 'bus' || type === 'aux')) {
    const to = b.output === MASTER_OUTPUT ? { id: MASTER_OUTPUT } : byName(b.output, ['bus', 'aux'])
    if (to) cmds.push({ op: 'setOutput', id, to: to.id })
    else skipped.push(`output to "${b.output}" (no such bus or return)`)
  }
}

/**
 * The single `batch` command that applies `preset` to a new track or to an existing one. `newId` makes fresh ids for inserts,
 * plugin slots and sends (ids are unique inside a project, so a preset never reuses the saved ones). Settings a target type
 * cannot hold (an instrument strip has no inserts; only instrument-host tracks take an instrument) are left out and listed in
 * `skipped`, as are routing names with no matching bus or return.
 */
export function trackPresetCommand(section: MusicSection, preset: TrackPreset, target: TrackPresetTarget, newId: () => string): PresetApplyResult {
  if (trackPresetProblem(preset) !== null) return { ok: false, reason: 'This preset is damaged and was not applied.' }
  const skipped: string[] = []
  const resolved = presetTarget(section, preset, target)
  if (!resolved.ok) return resolved
  const { type, id, cmds } = resolved
  const mix = MIX_TRACK_TYPES.includes(type) && type !== 'folder'
  const host = INSTRUMENT_HOST_TRACK_TYPES.includes(type)
  if (!mix && !host) return { ok: false, reason: `A ${type} track takes no preset.` }
  const b = preset.body

  // Strip fields. Instrument tracks accept only these (model INSTRUMENT_STRIP_FIELDS).
  cmds.push({
    op: 'setTrack', id, gainDb: b.gainDb, pan: b.pan,
    ...(b.color ? { color: b.color } : {}), ...(b.icon ? { icon: b.icon } : {}),
    ...(mix ? { invert: b.invert === true, inputTrimDb: b.inputTrimDb ?? 0, ...(b.soloSafe !== undefined ? { soloSafe: b.soloSafe } : {}) } : {})
  })
  if (!mix && (b.invert || b.inputTrimDb || b.soloSafe !== undefined)) skipped.push('polarity, trim and solo-safe (not on this track type)')

  if (mix) {
    if (b.inserts) cmds.push({ op: 'setInserts', target: id, inserts: b.inserts.map((i) => ({ ...clone(i), id: newId() })), label: 'Apply preset' })
    else if (target.kind === 'existing') cmds.push({ op: 'setInserts', target: id, inserts: [], label: 'Apply preset' })
  } else if (b.inserts?.length) skipped.push('built-in effects (not on this track type)')

  // Plugin slots: effects only on mixer tracks, instruments only on `instrument` tracks (model runPluginSlots).
  if (b.pluginSlots) {
    const slots = clone(b.pluginSlots).map((s) => (isObj(s) ? { ...s, id: newId() } : s))
    const fits = slots.every((s) => {
      const r = readSlot(s)
      if (r.status !== 'ok') return false
      return r.slot.plugin.category === 'instrument' ? type === 'instrument' : mix
    })
    if (fits) cmds.push({ op: 'setPluginSlots', target: id, slots, label: 'Apply preset' })
    else skipped.push('plugins (not usable on this track type)')
  } else if (target.kind === 'existing' && (mix || type === 'instrument') && section.tracks.find((x) => x.id === id)?.pluginSlots) {
    cmds.push({ op: 'setPluginSlots', target: id, slots: [], label: 'Apply preset' })
  }

  if (host && b.instrument && preset.kind === 'track') cmds.push({ op: 'setInstrument', id, instrument: clone(b.instrument) })
  else if (!host && b.instrument) skipped.push('instrument (not on this track type)')

  // Routing by name; sends and output only exist on audio / bus / aux tracks.
  routingCommands(section, b, target, type, id, newId, cmds, skipped)
  return { ok: true, command: { op: 'batch', label: target.kind === 'new' ? `Add track from preset "${preset.name}"` : `Apply preset "${preset.name}"`, commands: cmds }, skipped }
}
