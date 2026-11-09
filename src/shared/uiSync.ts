/**
 * Editor-owned UI state that pop-out windows share (D3.6). The project itself replicates through `replica.ts`; this
 * is everything else a panel in a window of its own needs from the editor: the clip/scene/panel selection, the preview
 * clock and meters, the saved looks (presets), import progress and the job list. The editor stays authoritative:
 * a view reads `UiState`, and changes it only by sending a `UiIntent` (a `set` of a view-writable key, or a named
 * `cmd` from the closed `COMMANDS` list that the editor runs itself). Everything a view sends is untrusted and
 * validated here. Pure: no Electron, no React.
 */
import type { JobSummary } from './jobs'
import type { FilterPreset, LayerPreset, LayoutPreset, ScanProgress, TextPreset } from './types'
import type { PerformanceSettings } from './perf'
import { normalizeInspector, type InspectorPrefs } from './inspector'
import { clockAt, isPlayRate } from './transport'
import { defaultTimelineView, parseTimelineView, type TimelineViewState } from './timelineView'
import type { MusicSelection } from './music/inspectorKinds'
import { sanitizeTrackMeters, type TrackMeter } from './trackMeters'

export interface UiSelection {
  keys: string[]
  anchor: string | null
}

/** The active preview as other windows see it (the editor's engine is the only one that plays). */
export interface UiClock {
  time: number
  /** The clock's time at the moment of sending (state updates are throttled), extrapolated while playing. */
  now: number
  duration: number
  fps: number
  playing: boolean
  /** Playback speed and direction (absent from older senders: 1 and +1). */
  rate?: number
  dir?: 1 | -1
  /** Playing backwards with frames dropped (absent from older senders). */
  skipped?: boolean
  buffering: boolean
  preparing: { ready: number; total: number; failed: number }
  flashing: boolean
  loudnessKey: string | null
  /** Meter peaks since the last message. */
  levels: { music: number; panels: number; master: number; clipping: boolean; dropped: number }
  /** Peak of each mixer channel a view asked for (`meters`). */
  channels: Record<string, number>
}

/** The editor's clock `elapsed` seconds after it was sent, at its rate and direction, kept inside `[0, duration]` like `Clock`. */
export const extrapolate = (c: Pick<UiClock, 'now' | 'duration' | 'rate' | 'dir'>, elapsed: number): number =>
  clockAt(c.now, c.dir === -1 ? -1 : 1, isPlayRate(c.rate) ? c.rate : 1, elapsed, c.duration)

export interface UiPresets {
  layout: LayoutPreset[]
  layer: LayerPreset[]
  text: TextPreset[]
  filter: FilterPreset[]
}

/** Loudness measurements the preview made (the editor measures; the Mixer shows them). */
export interface UiLoudness {
  running: boolean
  error: string | null
  measured: Record<string, number | null>
}

export interface UiState {
  selection: UiSelection
  /** Selected scenes (storyboard / timeline). */
  scenes: string[]
  /** The panel whose own settings are shown. */
  panel: number
  clock: UiClock | null
  presets: UiPresets
  scan: ScanProgress | null
  jobs: JobSummary[]
  /** How loud the preview plays on this computer (a listening setting, not part of any project). */
  monitor: { db: number; mute: boolean }
  loudness: UiLoudness
  performance: PerformanceSettings | null
  /** Timeline view state of the open project (zoom, scroll, hidden rows, sizes); view-writable, never in the project. */
  timelineView: TimelineViewState
  /** Inspector view state (open sections, pins, search, scroll) of this profile, shared by docked and detached Inspectors. */
  inspector: InspectorPrefs
  /** What the Inspector shows (clip, panel, scene, text, overlay, audio, background, library, none); derived by the editor. */
  kind: string
  /** DAW-CARRY-5b: the Music Studio selection (clip, track and note ids only), so a music pop-out and the editor's Inspector agree. */
  musicSelection: MusicSelection
}

export const emptyUi = (): UiState => ({
  selection: { keys: [], anchor: null },
  scenes: [],
  panel: 0,
  clock: null,
  presets: { layout: [], layer: [], text: [], filter: [] },
  scan: null,
  jobs: [],
  monitor: { db: 0, mute: false },
  loudness: { running: false, error: null, measured: {} },
  performance: null,
  timelineView: defaultTimelineView(),
  inspector: normalizeInspector(undefined),
  kind: 'none',
  musicSelection: { clips: [], track: null }
})

/**
 * DAW-CARRY-5c: the Music mixer pop-out's meters, relayed by the editor from its own `audio:meters` reports to a view that
 * asked (`musicMeters` command from a `musicMixer` window). Levels only: no input (microphone) level, no audio, no names.
 */
export interface MusicMeterFrame {
  outputPeak: number
  tracks: TrackMeter[]
}

/**
 * Editor to views. A `state` message carries the keys that changed (a full snapshot is every key). A `musicMeters`
 * message goes only to the view that asked (targeted send) and never touches the shared state.
 */
export type UiMessage = { kind: 'state'; patch: Partial<UiState> } | { kind: 'musicMeters'; frame: MusicMeterFrame }

/** At most one relayed music meter frame per view per this many ms (≤ 30 Hz; the audio service reports ~10 Hz). */
export const MUSIC_METER_MIN_MS = 33
/** A view's ask for music meters lapses this long after its last renewal. */
export const MUSIC_METER_WANT_MS = 3000
/** Most views that can hold a music meter ask at once (bounds the editor's table). */
export const MUSIC_METER_MAX_VIEWS = 16

/**
 * The relay frame from an `audio:meters` report (untrusted shape): output peak plus the tracks of the current music section
 * (`trackIds`), sanitized and capped by `sanitizeTrackMeters`. The input level is dropped. Used by the editor to build and by
 * the view to re-validate (pass `null` to keep every well formed track).
 */
export function musicMeterFrame(raw: unknown, trackIds: ReadonlySet<string> | null): MusicMeterFrame {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const p = o['outputPeak']
  const outputPeak = typeof p === 'number' && Number.isFinite(p) ? Math.min(1000, Math.max(0, p)) : 0
  const tracks = sanitizeTrackMeters(o['tracks']).filter((t) => !trackIds || trackIds.has(t.id))
  return { outputPeak, tracks }
}

/** A relayed frame as a view receives it (untrusted), or null when it is not a music meter message. */
export function parseMusicMeterMessage(m: unknown): MusicMeterFrame | null {
  if (!m || typeof m !== 'object' || (m as { kind?: unknown }).kind !== 'musicMeters') return null
  const f = (m as { frame?: unknown }).frame
  return f && typeof f === 'object' ? musicMeterFrame(f, null) : null
}

/**
 * Editor-side bookkeeping of which views asked for music meters (one instance per editor `uiSync`, never module-global). Only a
 * window main names as `musicMixer` may ask; asks lapse; each view has its own rate limit (frames in between are dropped).
 */
export class MusicMeterWants {
  private readonly wants = new Map<number, { until: number; last: number }>()

  /** Records or drops an ask. Returns false when it was refused (wrong panel, table full). */
  ask(from: number, panel: string | null, on: boolean, now: number): boolean {
    if (panel !== 'musicMixer') return false
    if (!on) {
      this.wants.delete(from)
      return true
    }
    const w = this.wants.get(from)
    if (!w && this.wants.size >= MUSIC_METER_MAX_VIEWS) return false
    this.wants.set(from, { until: now + MUSIC_METER_WANT_MS, last: w?.last ?? -Infinity })
    return true
  }

  /** Views still asking at `now` (lapsed asks are dropped). */
  live(now: number): number[] {
    for (const [v, w] of this.wants) if (w.until < now) this.wants.delete(v)
    return [...this.wants.keys()]
  }

  /** Views due a frame at `now` (live, and their last frame at least `MUSIC_METER_MIN_MS` ago); marks them sent. */
  due(now: number): number[] {
    const out: number[] = []
    for (const v of this.live(now)) {
      const w = this.wants.get(v)!
      if (now - w.last >= MUSIC_METER_MIN_MS) {
        w.last = now
        out.push(v)
      }
    }
    return out
  }

  clear(): void {
    this.wants.clear()
  }

  get size(): number {
    return this.wants.size
  }
}

/** Keys a view may write (the editor validates, applies and publishes the result). */
export const UI_WRITABLE = ['selection', 'scenes', 'panel', 'timelineView', 'musicSelection'] as const
export type UiWritable = (typeof UI_WRITABLE)[number]

export type UiIntent = { kind: 'set'; key: UiWritable; value: unknown } | { kind: 'cmd'; name: string; args?: unknown }

const MAX_KEYS = 20_000
const MAX_KEY_LEN = 200
const MAX_PATHS = 20_000
const MAX_PATH_LEN = 4096

const strings = (v: unknown, max: number): string[] | null => {
  if (!Array.isArray(v) || v.length > max) return null
  for (const s of v) if (typeof s !== 'string' || s.length > MAX_KEY_LEN) return null
  return v as string[]
}
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v < 1_000_000
/** Caps of the shared music selection: ids only (no names, paths or note data). */
export const MAX_MUSIC_CLIPS = 4096
export const MAX_MUSIC_NOTES = 20_000
const id = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= MAX_KEY_LEN

/** A music selection from a view (untrusted) with only its well formed ids, or null. Unknown fields are dropped. */
export function parseMusicSelection(value: unknown): MusicSelection | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const o = value as Record<string, unknown>
  const clips = strings(o['clips'], MAX_MUSIC_CLIPS)
  if (!clips || clips.some((c) => !c)) return null
  const track = o['track']
  if (!(track === null || id(track))) return null
  const out: MusicSelection = { clips: [...clips], track }
  if (o['midi'] !== undefined) {
    const m = o['midi'] as Record<string, unknown> | null
    if (!m || typeof m !== 'object' || !id(m['clipId'])) return null
    const notes = strings(m['noteIds'], MAX_MUSIC_NOTES)
    if (!notes || notes.some((n) => !n)) return null
    out.midi = { clipId: m['clipId'], noteIds: [...notes] }
  }
  return out
}

/** A writable key's value if it is well formed, else null. */
export function parseSet(key: unknown, value: unknown): { key: UiWritable; value: UiState[UiWritable] } | null {
  if (key === 'selection') {
    const o = (value ?? {}) as Record<string, unknown>
    const keys = strings(o['keys'], MAX_KEYS)
    const anchor = o['anchor']
    if (!keys || !(anchor === null || (typeof anchor === 'string' && anchor.length <= MAX_KEY_LEN))) return null
    return { key, value: { keys, anchor } }
  }
  if (key === 'scenes') {
    const ids = strings(value, MAX_KEYS)
    return ids ? { key, value: ids } : null
  }
  if (key === 'panel') return isInt(value) ? { key, value } : null
  if (key === 'timelineView') {
    const v = parseTimelineView(value)
    return v ? { key, value: v } : null
  }
  if (key === 'musicSelection') {
    const v = parseMusicSelection(value)
    return v ? { key, value: v } : null
  }
  return null
}

/** Commands a view may ask the editor to run. Each parser returns the cleaned arguments or null (refused). */
export const COMMANDS: Readonly<Record<string, (args: unknown) => unknown | null>> = {
  // Transport: the editor's preview engine is the only one that plays.
  seek: (a) => (typeof a === 'number' && Number.isFinite(a) && a >= 0 && a < 1e7 ? a : null),
  play: () => ({}),
  pause: () => ({}),
  toggle: () => ({}),
  stop: () => ({}),
  reverse: () => ({}),
  rate: (a) => (isPlayRate(a) ? a : null),
  step: (a) => (typeof a === 'number' && Number.isInteger(a) && Math.abs(a) <= 1000 ? a : null),
  flash: (a) => (typeof a === 'boolean' ? a : null),
  // Meter peaks cost the editor a read, so a view asks for them (and renews the ask) only while it shows meters.
  meters: (a) => {
    const o = (a ?? {}) as Record<string, unknown>
    const ids = strings(o['ids'], 200)
    return ids && typeof o['on'] === 'boolean' ? { on: o['on'], ids } : null
  },
  // DAW-CARRY-5c: the Music mixer pop-out asks for the relayed music meters (the editor accepts it only from a musicMixer window).
  musicMeters: (a) => {
    const o = (a ?? {}) as Record<string, unknown>
    return typeof o['on'] === 'boolean' ? { on: o['on'] } : null
  },
  // Things only the editor can do (its dialogs, the import scan, the export dialog).
  import: (a) => {
    const o = (a ?? {}) as Record<string, unknown>
    const paths = strings(o['paths'], MAX_PATHS)
    if (!paths || paths.some((p) => p.length > MAX_PATH_LEN)) return null
    return { paths: o['paths'], recursive: o['recursive'] !== false, music: o['music'] === true }
  },
  assign: (a) => strings(a, MAX_KEYS),
  addToPanel: (a) => {
    const o = (a ?? {}) as Record<string, unknown>
    if (!isInt(o['panel'])) return null
    const ids = o['ids'] === undefined ? undefined : strings(o['ids'], MAX_KEYS)
    return ids === null ? null : { panel: o['panel'], ...(ids ? { ids } : {}) }
  },
  relink: (a) => strings(a, MAX_KEYS),
  fromLibrary: (a) => (a === 'media' || a === 'music' ? a : null),
  cancelScan: () => ({}),
  monitor: (a) => {
    const o = (a ?? {}) as Record<string, unknown>
    return typeof o['db'] === 'number' && Number.isFinite(o['db']) && typeof o['mute'] === 'boolean' ? { db: o['db'], mute: o['mute'] } : null
  },
  performance: (a) => (a && typeof a === 'object' && !Array.isArray(a) ? a : null),
  jobOutputs: (a) => {
    const o = (a ?? {}) as Record<string, unknown>
    return typeof o['id'] === 'string' && o['id'].length <= MAX_KEY_LEN ? { id: o['id'], use: o['use'] === true } : null
  },
  openPerformance: () => ({}),
  openSplit: (a) => (typeof a === 'string' && a.length <= MAX_PATH_LEN ? a : null),
  reroll: () => ({}),
  export: () => ({}),
  inspector: (a) => normalizeInspector(a),
  presets: (a) => {
    const o = (a ?? {}) as Record<string, unknown>
    if (!(o['kind'] === 'layout' || o['kind'] === 'layer' || o['kind'] === 'text' || o['kind'] === 'filter') || !Array.isArray(o['list']) || o['list'].length > 500) return null
    return { kind: o['kind'], list: o['list'] }
  },
}

/** A view's intent (untrusted) as something the editor may run, or null. */
export function parseUiIntent(raw: unknown): UiIntent | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r['kind'] === 'set') {
    const s = parseSet(r['key'], r['value'])
    return s ? { kind: 'set', key: s.key, value: s.value } : null
  }
  if (r['kind'] === 'cmd' && typeof r['name'] === 'string' && Object.prototype.hasOwnProperty.call(COMMANDS, r['name'])) {
    const args = COMMANDS[r['name']]!(r['args'])
    return args === null ? null : { kind: 'cmd', name: r['name'], args }
  }
  return null
}

/** Applies a patch to a view's copy of the state. */
export const applyUi = (state: UiState, m: UiMessage): UiState => (m.kind === 'state' ? { ...state, ...m.patch } : state)
