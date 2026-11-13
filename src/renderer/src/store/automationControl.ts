import { useMemo, useSyncExternalStore } from 'react'
import { pathKey } from '../../../shared/sceneCollapse'
import { isAutomationMode, type AutomationMode } from '../../../shared/music/automationModes'
import { AutomationRecorder, recordCommand, type RecordedGesture } from '../../../shared/music/automationRecord'
import { engineSection, findLane, laneKey, newLaneAnchor, newLaneCommand, nextAutomationMode, recordsGestures, staticValue, type LaneRef } from '../../../shared/music/automationControl'
import type { MusicSection } from '../../../shared/music/model'
import { TempoMap } from '../../../shared/music/timebase'
import { getState as getProjectState, subscribe as subscribeProject } from './project'
import { musicCommand } from './musicEdits'
import { musicPlayhead, musicPlaying, onMusicPlaying } from './musicTransport'

/**
 * DAW-E7d: per-strip automation mode and live gesture recording.
 *
 * The mode (off / read / write / touch / latch / trim) is project VIEW state, not music data: kept per saved project in local
 * storage (hashed path, like the track heights), in memory for an unsaved one; no project format change. The mixer strip button,
 * the track header button and the `music.automationMode` command all read and write this one store.
 *
 * Gestures: a fader / pan / dry-wet control calls `laneValue` while it moves and `laneRelease` when let go. While the transport
 * runs and the strip is in write / touch / latch, the value goes to an `AutomationRecorder` (not to the static setting) and the
 * lane is overridden (its live value plays as the static setting, see `engineSection`). A finished gesture (touch: release;
 * write / latch: transport stop) becomes ONE `recordCommand` batch, so one undo step.
 */
const PREFIX = 'mm.autoModes.'
type Modes = Readonly<Record<string, AutomationMode>>
const EMPTY: Modes = Object.freeze({})
const mem = new Map<string, Modes>()
const subs = new Set<() => void>()
let version = 0
const emit = (): void => {
  version++
  subs.forEach((f) => f())
}
const subscribe = (f: () => void): (() => void) => {
  subs.add(f)
  const off = subscribeProject(f) // a loaded / saved-as project has its own modes
  return () => {
    subs.delete(f)
    off()
  }
}

function currentKey(): string {
  return pathKey(getProjectState().filePath)
}

function parseModes(raw: unknown): Modes {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return EMPTY
  const out: Record<string, AutomationMode> = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 512)) if (k.length <= 128 && isAutomationMode(v) && v !== 'read') out[k] = v
  return Object.freeze(out)
}

export function automationModes(): Modes {
  const key = currentKey()
  const have = mem.get(key)
  if (have) return have
  let m = EMPTY
  if (key) {
    try {
      const raw = localStorage.getItem(PREFIX + key)
      if (raw) m = parseModes(JSON.parse(raw))
    } catch {
      /* storage unavailable or malformed: every strip reads */
    }
  }
  mem.set(key, m)
  return m
}

/** Mode of a strip (`master` or a track id); default read. */
export const automationModeOf = (target: string): AutomationMode => automationModes()[target] ?? 'read'

export function setAutomationMode(target: string, mode: AutomationMode): void {
  if (!isAutomationMode(mode) || automationModeOf(target) === mode) return
  endGesturesOf(target) // a gesture never outlives the mode it was recorded in
  const key = currentKey()
  const next: Record<string, AutomationMode> = { ...automationModes() }
  if (mode === 'read') delete next[target]
  else next[target] = mode
  const frozen = Object.freeze(next)
  mem.set(key, frozen)
  if (key) {
    try {
      if (Object.keys(frozen).length) localStorage.setItem(PREFIX + key, JSON.stringify(frozen))
      else localStorage.removeItem(PREFIX + key)
    } catch {
      /* memory only */
    }
  }
  emit()
}

export const cycleAutomationMode = (target: string): void => setAutomationMode(target, nextAutomationMode(automationModeOf(target)))

export const useAutomationMode = (target: string): AutomationMode => useSyncExternalStore(subscribe, () => automationModeOf(target), () => automationModeOf(target))

// ---- gestures -------------------------------------------------------------------------------------------------------------

interface Active { ref: LaneRef; curveId: string; rec: AutomationRecorder; touched: boolean; live: number; lastSample: number }
const active = new Map<string, Active>()
/** Curve id -> live value while a gesture overrides the lane. */
let live: ReadonlyMap<string, number> = new Map()

function section(): MusicSection | null {
  const m = getProjectState().project.music as MusicSection | undefined
  return m && Array.isArray(m.tracks) ? m : null
}
function tempoOf(s: MusicSection): TempoMap | undefined {
  try {
    return new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  } catch {
    return undefined
  }
}
const newCurveId = (): string => `auto-${crypto.randomUUID().slice(0, 12)}`

function setLive(next: Map<string, number>): void {
  live = next
  emit()
}

/** Whether a gesture on `ref` would be recorded now (strip in write / touch / latch and the transport running). */
export const laneRecordsNow = (ref: LaneRef): boolean => musicPlaying() && recordsGestures(automationModeOf(ref.target))

/**
 * A live value of a control. True when it was taken by automation recording: the caller must then NOT change the static
 * setting (the value is recorded into the lane instead).
 */
export function laneValue(ref: LaneRef, v: number): boolean {
  const key = laneKey(ref)
  let a = active.get(key)
  const at = musicPlayhead()
  if (!a) {
    if (!laneRecordsNow(ref)) return false
    const s = section()
    if (!s) return false
    const mode = automationModeOf(ref.target)
    a = { ref, curveId: findLane(s, ref)?.id ?? newCurveId(), rec: new AutomationRecorder(mode, ref.prop, Math.max(1, Math.round(s.sampleRate / 100))), touched: false, live: v, lastSample: at }
    a.rec.push({ t: 'transport', running: true }, at, v)
    active.set(key, a)
  }
  if (!a.touched) {
    a.rec.push({ t: 'touch' }, at, v)
    a.touched = true
  }
  a.live = v
  a.lastSample = Math.max(a.lastSample, at)
  handle(a, a.rec.push({ t: 'value', v }, a.lastSample, v).done)
  if (active.has(key)) setLive(new Map(live).set(a.curveId, v))
  return true
}

/** The control was let go. True when it belonged to a recorded gesture (the caller must not commit a static change). */
export function laneRelease(ref: LaneRef): boolean {
  const a = active.get(laneKey(ref))
  if (!a) return false
  if (a.touched) {
    a.touched = false
    handle(a, a.rec.push({ t: 'release' }, Math.max(musicPlayhead(), a.lastSample), a.live).done)
  }
  return true
}

/** Ends a lane's gesture: one command (one undo step) when points were recorded. */
function handle(a: Active, g: RecordedGesture | null): void {
  if (!g) return
  finish(a, g)
}

function finish(a: Active, g: RecordedGesture): void {
  active.delete(laneKey(a.ref))
  const next = new Map(live)
  next.delete(a.curveId)
  const s = section()
  if (s) {
    const tempo = tempoOf(s)
    const curve = findLane(s, a.ref)
    const cmd = recordCommand(
      { curveId: curve?.id ?? a.curveId, curve, ...(curve ? {} : { create: { target: a.ref.target, prop: a.ref.prop, anchor: newLaneAnchor(tempo), ...(a.ref.param ? { param: { ...a.ref.param } } : {}) } }) },
      g, tempo
    )
    if (cmd) musicCommand(cmd)
  }
  setLive(next)
}

/** Transport stopped: write / latch gestures end (latch keeps its held value up to the stop position). */
function stopAll(): void {
  for (const a of [...active.values()]) {
    const at = Math.max(musicPlayhead(), a.lastSample)
    if (a.rec.state.mode === 'latch' && !a.touched && a.rec.state.latched !== null) a.rec.push({ t: 'value', v: a.rec.state.latched }, at, a.live)
    const r = a.rec.push({ t: 'transport', running: false }, at, a.live)
    if (r.done) finish(a, r.done)
    else {
      active.delete(laneKey(a.ref))
      const next = new Map(live)
      next.delete(a.curveId)
      setLive(next)
    }
  }
}

function endGesturesOf(target: string): void {
  if ([...active.values()].some((a) => a.ref.target === target)) stopAll()
}

onMusicPlaying((p) => {
  if (!p) stopAll()
})

/** Test hook: ends every gesture as a transport stop would. */
export const stopAutomationGestures = (): void => stopAll()

/** Curve ids overridden by a live gesture now. */
export const overriddenLanes = (): ReadonlySet<string> => new Set(live.keys())

/** The section the engine plays now (modes + live overrides applied; the project is never changed). */
export const engineSectionNow = (s: MusicSection): MusicSection => engineSection(s, { modeOf: automationModeOf, live })

/** Same, as a hook (re-computed when a mode or a live value changes). */
export function useEngineSection(s: MusicSection | null): MusicSection | null {
  const v = useSyncExternalStore(subscribe, () => version)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (s ? engineSectionNow(s) : null), [s, v])
}

/** True when the lane already exists (slot menu shows its "Automate ..." entry checked). */
export function hasAutomationLane(ref: LaneRef): boolean {
  const s = section()
  return !!s && !!findLane(s, ref)
}

/** "Automate ..." from a plugin slot menu: creates the lane with the control's current value at the playhead (one undo step). */
export function addAutomationLane(ref: LaneRef): string | null {
  const s = section()
  if (!s) return 'No music section is open.'
  if (findLane(s, ref)) return null
  const cmd = newLaneCommand(s, ref, newCurveId(), staticValue(s, ref), musicPlayhead(), tempoOf(s))
  return cmd ? musicCommand(cmd) : 'The lane could not be placed.'
}
