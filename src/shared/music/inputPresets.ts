/**
 * Input assignment presets + multi-input band setup (R12b-input-presets).
 *
 * Pure and Electron-free. Reuses `InputAssignment` / monitor modes from `recording.ts`.
 * User-visible UI stays behind Labs flag `labs.inputPresets` (default off) until 1.6.11 is published.
 * Nothing here runs on the audio thread: presets are control-plane data only.
 */
import { getStandardLayout, type Layout } from './channelLayout'
import type { MusicCommand, MusicSection } from './model'
import {
  checkInputAssignment,
  MAX_DEVICE_INPUTS,
  parseMonitorMode,
  type InputAssignment,
  type MonitorMode
} from './recording'

/** Labs / 1.6.12 gate id (must match `LABS_FLAGS` in shared/flags.ts). */
export const INPUT_PRESETS_LABS_ID = 'labs.inputPresets' as const

/** Band setup focuses on 8–16 inputs; device may expose more (capped by MAX_DEVICE_INPUTS). */
export const MULTI_INPUT_UI_MAX = 16
export const MULTI_INPUT_UI_MIN = 8

/** Default strip colours for new rows (same palette as musicUi TRACK_COLORS; kept local so shared stays free of UI). */
export const INPUT_ROW_COLORS: readonly string[] = Object.freeze([
  '#e5484d', '#f76b15', '#f5d90a', '#30a46c', '#12a594', '#0090ff', '#6e56cf', '#d6409f'
])

/** Short names for `INPUT_ROW_COLORS` (same order), shown next to the swatch so a colour is never a raw hex. */
const INPUT_ROW_COLOR_NAMES: readonly string[] = Object.freeze(['Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue', 'Purple', 'Pink'])

/** "Red", "Blue", ... for a palette colour; "Default" for none; "Custom" for a hex outside the palette. */
export function inputColorName(color: string | null | undefined): string {
  if (!color) return 'Default'
  const i = INPUT_ROW_COLORS.indexOf(color.toLowerCase())
  return i >= 0 ? INPUT_ROW_COLOR_NAMES[i] ?? 'Custom' : 'Custom'
}

/** Row pairing as state + action labels: "Mono" with "Pair with next", "Stereo 1+2" with "Split". */
export function inputPairingLabels(pairing: InputPairing, channels: readonly number[]): { state: string; action: string } {
  if (pairing === 'stereo') return { state: `Stereo ${(channels[0] ?? 0) + 1}+${(channels[1] ?? 0) + 1}`, action: 'Split' }
  return { state: 'Mono', action: 'Pair with next' }
}

/** Why a mono row cannot be paired, or null when it can (last row / next row already paired). */
export function inputPairBlockedReason(rows: readonly MultiInputGridRow[], index: number): string | null {
  const row = rows[index]
  if (!row || row.pairing !== 'mono') return null
  const next = rows[index + 1]
  if (!next) return 'Last input: there is no next input to pair with'
  if (next.pairing !== 'mono') return 'The next input is already part of a stereo pair'
  return null
}

/** Interface name for the dialog heading: a raw backend id ("unknown", "wasapi") or empty label reads as "this audio input". */
export function friendlyInterfaceLabel(label: string | null | undefined): string {
  const t = (label ?? '').trim()
  if (!t || /^(unknown|default|audio input|null|wasapi|asio|none)$/i.test(t)) return 'this audio input'
  return t
}

/** Note after Create tracks: existing audio tracks are renamed, missing ones created. */
export function bandSetupDoneNote(count: number): string {
  return `Set up ${count} track${count === 1 ? '' : 's'} (renamed or created).`
}

export type InputPairing = 'mono' | 'stereo'

export interface InputPresetRow {
  /** Track / strip name shown when creating tracks. */
  name: string
  /** `#rrggbb` or null for the default strip colour. */
  color: string | null
  pairing: InputPairing
  /** Device input channel indices (same contract as `InputAssignment.channels`). */
  channels: number[]
  monitor: MonitorMode
  /** When applying a preset, arm these tracks (default true for band setups). */
  armed: boolean
}

export interface InputPreset {
  id: string
  name: string
  /**
   * Stable interface key (backend + driver / device id). Presets are stored per interface so a
   * Scarlett layout is not offered for a different box.
   */
  interfaceId: string
  /** Display label at save time (e.g. "Scarlett Solo"); not used for matching. */
  interfaceLabel: string
  rows: InputPresetRow[]
  /** Wall-clock ms when last saved (prefs / UI sort only; never on the audio thread). */
  updatedAtMs: number
}

export interface MultiInputGridRow extends InputPresetRow {
  /** Inclusive start index into the device input list this row covers. */
  inputIndex: number
}

const COLOR_RE = /^#[0-9a-fA-F]{6}$/
const NAME_MAX = 200
const PRESET_NAME_MAX = 120
const INTERFACE_ID_MAX = 256

function layoutFor(pairing: InputPairing): Layout {
  return pairing === 'stereo' ? getStandardLayout('2.0')! : getStandardLayout('mono')!
}

function clampName(s: string, max: number): string {
  return s.trim().slice(0, max)
}

/** Validates a single row against the open device. Returns an error string or null. */
export function checkInputPresetRow(row: InputPresetRow, deviceInputs: number): string | null {
  if (!row || typeof row !== 'object') return 'Row is missing.'
  if (typeof row.name !== 'string' || !row.name.trim()) return 'Each input needs a name.'
  if (row.name.length > NAME_MAX) return `Names are limited to ${NAME_MAX} characters.`
  if (row.color !== null && (typeof row.color !== 'string' || !COLOR_RE.test(row.color))) return 'Colour must be #rrggbb or none.'
  if (row.pairing !== 'mono' && row.pairing !== 'stereo') return 'Pairing must be mono or stereo.'
  const need = row.pairing === 'stereo' ? 2 : 1
  if (!Array.isArray(row.channels) || row.channels.length !== need) {
    return row.pairing === 'stereo' ? 'A stereo row needs two input channels.' : 'A mono row needs one input channel.'
  }
  const assignment: InputAssignment = { channels: row.channels }
  return checkInputAssignment(assignment, layoutFor(row.pairing), deviceInputs)
}

/** Validates a whole preset. Rows may not share a device input. */
export function checkInputPreset(preset: InputPreset, deviceInputs: number): string | null {
  if (!preset || typeof preset !== 'object') return 'Preset is missing.'
  if (typeof preset.id !== 'string' || !preset.id.trim()) return 'Preset id is required.'
  if (typeof preset.name !== 'string' || !preset.name.trim()) return 'Preset name is required.'
  if (preset.name.length > PRESET_NAME_MAX) return `Preset names are limited to ${PRESET_NAME_MAX} characters.`
  if (typeof preset.interfaceId !== 'string' || !preset.interfaceId.trim()) return 'Interface id is required.'
  if (preset.interfaceId.length > INTERFACE_ID_MAX) return 'Interface id is too long.'
  if (!Array.isArray(preset.rows) || preset.rows.length === 0) return 'A preset needs at least one input row.'
  if (preset.rows.length > Math.min(MULTI_INPUT_UI_MAX, MAX_DEVICE_INPUTS)) {
    return `A preset can cover at most ${MULTI_INPUT_UI_MAX} tracks.`
  }
  const seen = new Set<number>()
  for (let i = 0; i < preset.rows.length; i++) {
    const row = preset.rows[i]!
    const err = checkInputPresetRow(row, deviceInputs)
    if (err) return `Row ${i + 1}: ${err}`
    for (const c of row.channels) {
      if (seen.has(c)) return `Input ${c + 1} is used on more than one track.`
      seen.add(c)
    }
  }
  return null
}

function parseRow(raw: unknown): InputPresetRow | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const pairing: InputPairing = o.pairing === 'stereo' ? 'stereo' : o.pairing === 'mono' ? 'mono' : 'mono'
  const channels = Array.isArray(o.channels) ? o.channels.filter((c): c is number => Number.isInteger(c) && c >= 0) : []
  const color = typeof o.color === 'string' && COLOR_RE.test(o.color) ? o.color.toLowerCase() : null
  const name = typeof o.name === 'string' ? clampName(o.name, NAME_MAX) : ''
  if (!name || channels.length === 0) return null
  return {
    name,
    color,
    pairing,
    channels,
    monitor: parseMonitorMode(o.monitor),
    armed: o.armed !== false
  }
}

/** Parse a prefs / file blob into presets; skips corrupt entries instead of failing the whole list. */
export function parseInputPresets(raw: unknown): InputPreset[] {
  if (!Array.isArray(raw)) return []
  const out: InputPreset[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const o = item as Record<string, unknown>
    const id = typeof o.id === 'string' ? o.id.trim() : ''
    const name = typeof o.name === 'string' ? clampName(o.name, PRESET_NAME_MAX) : ''
    const interfaceId = typeof o.interfaceId === 'string' ? o.interfaceId.trim().slice(0, INTERFACE_ID_MAX) : ''
    const interfaceLabel = typeof o.interfaceLabel === 'string' ? clampName(o.interfaceLabel, PRESET_NAME_MAX) : interfaceId
    const rows = Array.isArray(o.rows) ? o.rows.map(parseRow).filter((r): r is InputPresetRow => r !== null) : []
    const updatedAtMs = typeof o.updatedAtMs === 'number' && Number.isFinite(o.updatedAtMs) ? o.updatedAtMs : 0
    if (!id || !name || !interfaceId || rows.length === 0) continue
    out.push({ id, name, interfaceId, interfaceLabel, rows, updatedAtMs })
  }
  return out
}

/** JSON-safe snapshot for prefs. */
export function serializeInputPresets(list: readonly InputPreset[]): unknown[] {
  return list.map((p) => ({
    id: p.id,
    name: p.name,
    interfaceId: p.interfaceId,
    interfaceLabel: p.interfaceLabel,
    updatedAtMs: p.updatedAtMs,
    rows: p.rows.map((r) => ({
      name: r.name,
      color: r.color,
      pairing: r.pairing,
      channels: [...r.channels],
      monitor: r.monitor,
      armed: r.armed
    }))
  }))
}

/** Upsert by id; returns a new array. */
export function upsertInputPreset(list: readonly InputPreset[], preset: InputPreset): InputPreset[] {
  const i = list.findIndex((p) => p.id === preset.id)
  if (i < 0) return [...list, preset]
  const next = list.slice()
  next[i] = preset
  return next
}

export function removeInputPreset(list: readonly InputPreset[], id: string): InputPreset[] {
  return list.filter((p) => p.id !== id)
}

export function presetsForInterface(list: readonly InputPreset[], interfaceId: string): InputPreset[] {
  return list.filter((p) => p.interfaceId === interfaceId).sort((a, b) => b.updatedAtMs - a.updatedAtMs || a.name.localeCompare(b.name))
}

/**
 * Default multi-input grid: one mono row per input up to `MULTI_INPUT_UI_MAX`.
 * Names default to "Input N"; colours cycle `INPUT_ROW_COLORS`.
 */
export function defaultMultiInputGrid(deviceInputs: number): MultiInputGridRow[] {
  const n = Math.min(Math.max(0, deviceInputs), MULTI_INPUT_UI_MAX, MAX_DEVICE_INPUTS)
  const rows: MultiInputGridRow[] = []
  for (let i = 0; i < n; i++) {
    rows.push({
      inputIndex: i,
      name: `Input ${i + 1}`,
      color: INPUT_ROW_COLORS[i % INPUT_ROW_COLORS.length] ?? null,
      pairing: 'mono',
      channels: [i],
      monitor: 'off',
      armed: true
    })
  }
  return rows
}

/**
 * Pair two consecutive mono rows into one stereo row (left = even index preferred).
 * Returns null when the row cannot be paired (already stereo, last mono without a neighbour, etc.).
 */
export function pairGridRow(rows: readonly MultiInputGridRow[], index: number): MultiInputGridRow[] | null {
  const row = rows[index]
  if (!row || row.pairing !== 'mono') return null
  const next = rows[index + 1]
  if (!next || next.pairing !== 'mono') return null
  const left = Math.min(row.channels[0]!, next.channels[0]!)
  const right = Math.max(row.channels[0]!, next.channels[0]!)
  if (right !== left + 1) return null
  const merged: MultiInputGridRow = {
    inputIndex: left,
    name: row.name || next.name || `Inputs ${left + 1}-${right + 1}`,
    color: row.color ?? next.color,
    pairing: 'stereo',
    channels: [left, right],
    monitor: row.monitor,
    armed: row.armed || next.armed
  }
  return [...rows.slice(0, index), merged, ...rows.slice(index + 2)]
}

/** Split a stereo row back into two mono rows. */
export function unpairGridRow(rows: readonly MultiInputGridRow[], index: number): MultiInputGridRow[] | null {
  const row = rows[index]
  if (!row || row.pairing !== 'stereo' || row.channels.length !== 2) return null
  const [a, b] = row.channels
  const left: MultiInputGridRow = {
    inputIndex: a!,
    name: `${row.name} L`,
    color: row.color,
    pairing: 'mono',
    channels: [a!],
    monitor: row.monitor,
    armed: row.armed
  }
  const right: MultiInputGridRow = {
    inputIndex: b!,
    name: `${row.name} R`,
    color: row.color,
    pairing: 'mono',
    channels: [b!],
    monitor: row.monitor,
    armed: row.armed
  }
  return [...rows.slice(0, index), left, right, ...rows.slice(index + 1)]
}

export interface CreateTracksFromInputsPlan {
  /** One undo batch: addTrack (+ optional setTrack colour) for each missing audio track slot. */
  commands: MusicCommand[]
  /** Channel groups for `rec.configure` (same order as recording inputs). */
  configureChannels: number[][]
  /** Monitor / arm to apply per configured input after configure succeeds. */
  trackOptions: { monitor: MonitorMode; armed: boolean }[]
  problems: string[]
  /** Undo label for the batch. */
  label: string
}

/**
 * Build project commands + recorder configure arrays from a grid / preset rows.
 * Input i maps to the i-th audio track (existing tracks are renamed/recoloured; missing ones are added).
 * All track mutations are intended as ONE undo step (`batch` with `label`).
 */
export function planCreateTracksFromInputs(
  section: MusicSection | null,
  rows: readonly InputPresetRow[],
  deviceInputs: number,
  newId: () => string,
  label = 'Create tracks from inputs'
): CreateTracksFromInputsPlan {
  const problems: string[] = []
  if (rows.length === 0) return { commands: [], configureChannels: [], trackOptions: [], problems: ['No inputs selected.'], label }
  const seen = new Set<number>()
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!
    const err = checkInputPresetRow(row, deviceInputs)
    if (err) problems.push(`Row ${i + 1}: ${err}`)
    for (const c of row.channels) {
      if (seen.has(c)) problems.push(`Input ${c + 1} is used on more than one track.`)
      seen.add(c)
    }
  }
  if (problems.length) return { commands: [], configureChannels: [], trackOptions: [], problems, label }

  const audio = (section?.tracks ?? []).filter((t) => t.type === 'audio')
  const commands: MusicCommand[] = []
  const configureChannels: number[][] = []
  const trackOptions: { monitor: MonitorMode; armed: boolean }[] = []

  rows.forEach((row, i) => {
    configureChannels.push([...row.channels])
    trackOptions.push({ monitor: row.monitor, armed: row.armed })
    let trackId = audio[i]?.id
    if (!trackId) {
      trackId = newId()
      commands.push({ op: 'addTrack', id: trackId, name: row.name.slice(0, NAME_MAX), type: 'audio' })
      if (row.color) commands.push({ op: 'setTrack', id: trackId, color: row.color })
    } else {
      if (audio[i]!.name !== row.name) commands.push({ op: 'renameTrack', id: trackId, name: row.name.slice(0, NAME_MAX) })
      if (row.color && audio[i]!.color !== row.color) commands.push({ op: 'setTrack', id: trackId, color: row.color })
      else if (row.color === null && audio[i]!.color) commands.push({ op: 'setTrack', id: trackId, color: null })
    }
  })

  return { commands, configureChannels, trackOptions, problems: [], label }
}

/** Channel groups only (apply preset to an already-matching track count without renaming). */
export function presetConfigureChannels(preset: InputPreset, deviceInputs: number): { channels: number[][]; error: string | null } {
  const err = checkInputPreset(preset, deviceInputs)
  if (err) return { channels: [], error: err }
  return { channels: preset.rows.map((r) => [...r.channels]), error: null }
}

/** Build a new preset from the current grid. */
export function makeInputPreset(args: {
  id: string
  name: string
  interfaceId: string
  interfaceLabel: string
  rows: readonly InputPresetRow[]
  nowMs: number
}): InputPreset {
  return {
    id: args.id,
    name: clampName(args.name, PRESET_NAME_MAX) || 'Untitled preset',
    interfaceId: args.interfaceId.trim().slice(0, INTERFACE_ID_MAX),
    interfaceLabel: clampName(args.interfaceLabel, PRESET_NAME_MAX) || args.interfaceId,
    rows: args.rows.map((r) => ({
      name: clampName(r.name, NAME_MAX) || 'Input',
      color: r.color,
      pairing: r.pairing,
      channels: [...r.channels],
      monitor: r.monitor,
      armed: r.armed
    })),
    updatedAtMs: args.nowMs
  }
}
