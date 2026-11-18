/**
 * Note repeat (1.6.14 / R14xbb): session settings + control-plane scheduler / engine-path wiring.
 * Does not touch the audio thread; UI feeds a NoteSink (on-screen keyboard / instrument).
 * When the engine path is active (Labs on, service running, instrument host up, settings published),
 * pad events are plain note-on/note-off so the engine repeater owns timing. Otherwise host-timer
 * NoteRepeatScheduler is the fallback.
 */
import { useSyncExternalStore } from 'react'
import {
  DEFAULT_NOTE_REPEAT,
  NOTE_REPEAT_LABS_ID,
  NoteRepeatScheduler,
  noteRepeatEmitPath,
  noteRepeatSetPayload,
  sanitizeNoteRepeat,
  type NoteRepeatSettings
} from '../../../shared/music/noteRepeat'
import type { NoteSink } from '../../../shared/music/onScreenKeyboard'
import { projectBpmAtZero } from '../../../shared/music/samplePreview'
import { readMusic } from '../../../shared/music/model'
import { getState } from './project'
import { musicSelection } from './musicSelection'

/** Labs local flags (same key as LabsSettingsSection; store must not import the view). */
const LABS_LOCAL_KEY = 'montage.labs.flags'
function labsOn(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false
    const raw = localStorage.getItem(LABS_LOCAL_KEY)
    if (!raw) return false
    const parsed = JSON.parse(raw) as Record<string, unknown>
    return parsed[NOTE_REPEAT_LABS_ID] === true
  } catch {
    return false
  }
}

export {
  NOTE_REPEAT_LABS_ID,
  DEFAULT_NOTE_REPEAT,
  NOTE_REPEAT_RATES,
  sanitizeNoteRepeat,
  sixteenLevelsPads,
  mapPadThroughLevels,
  planNoteRepeatHits,
  noteRepeatStepMs,
  noteRepeatEmitPath,
  noteRepeatSetPayload
} from '../../../shared/music/noteRepeat'

const SETTINGS_KEY = 'montage.noteRepeat.settings'

let settings: NoteRepeatSettings = loadSettings()
const listeners = new Set<() => void>()
let scheduler: NoteRepeatScheduler | null = null
let sink: NoteSink | null = null
/** True after a successful publish with enabled:true (engine owns repeats). */
let enginePathActive = false
let publishChain: Promise<void> = Promise.resolve()

function loadSettings(): NoteRepeatSettings {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_NOTE_REPEAT }
    return sanitizeNoteRepeat(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null'))
  } catch {
    return { ...DEFAULT_NOTE_REPEAT }
  }
}

function emit(): void {
  listeners.forEach((l) => l())
}

export function getNoteRepeatSettings(): NoteRepeatSettings {
  return settings
}

export function noteRepeatEnginePathActive(): boolean {
  return enginePathActive
}

export function setNoteRepeatSettings(next: NoteRepeatSettings): void {
  settings = sanitizeNoteRepeat(next)
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    /* ignore */
  }
  emit()
  void publishNoteRepeatToEngine()
}

export function useNoteRepeatSettings(): NoteRepeatSettings {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    getNoteRepeatSettings
  )
}

/** Register where note events go (on-screen keyboard / instrument host). */
export function setNoteRepeatSink(next: NoteSink | null): void {
  sink = next
  scheduler?.dispose()
  scheduler = next ? new NoteRepeatScheduler(next) : null
}

export function projectBpmForNoteRepeat(): number {
  const read = readMusic(getState().project.music)
  if (read.status !== 'ok') return 120
  return projectBpmAtZero(read.section.tempoMap)
}

/** Selected MIDI/instrument/drum track id ('' when none). Main maps it to the running host's own wire track. */
function currentLiveTrackId(): string {
  const read = readMusic(getState().project.music)
  if (read.status !== 'ok') return ''
  const id = musicSelection().track
  const t = id ? read.section.tracks.find((x) => x.id === id) : undefined
  return t && (t.type === 'midi' || t.type === 'instrument' || t.type === 'drum') ? t.id : ''
}

/**
 * Push current Labs + tempo + live track to a running engine only (never starts the service).
 * Updates enginePathActive from the reply so pad handlers pick one path.
 */
export function publishNoteRepeatToEngine(): Promise<void> {
  const run = publishChain.then(async () => {
    const api = typeof window !== 'undefined' ? window.api?.audio?.noteRepeatSet : undefined
    if (!api) {
      enginePathActive = false
      return
    }
    const payload = noteRepeatSetPayload(getNoteRepeatSettings(), {
      labsOn: labsOn(),
      trackId: currentLiveTrackId(),
      bpm: projectBpmForNoteRepeat()
    })
    try {
      const reply = (await api(payload)) as { ok?: boolean; enginePath?: boolean } | null
      enginePathActive = reply?.ok === true && reply.enginePath === true
    } catch {
      enginePathActive = false
    }
  })
  publishChain = run.then(
    () => undefined,
    () => undefined
  )
  return run
}

/**
 * How each held pitch was started, so its release uses the same path even if the engine path flips while it is held
 * (a publish reply lands, Labs or settings change). Otherwise a plain note-on could be "released" by only stopping the
 * timer, leaving a stuck note.
 */
const heldPath = new Map<number, 'note' | 'host-timer'>()

/** Pad/key down: engine path = one note-on; otherwise host-timer scheduler or passthrough. */
export function noteRepeatPadDown(pitch: number, velocity: number): void {
  const s = getNoteRepeatSettings()
  const path = noteRepeatEmitPath(s, enginePathActive)
  if (!scheduler || !sink || path === 'passthrough' || path === 'engine') {
    scheduler?.stop()
    heldPath.set(pitch, 'note')
    sink?.({ kind: 'noteOn', pitch, velocity })
    return
  }
  heldPath.set(pitch, 'host-timer')
  scheduler.start(s, pitch, velocity, projectBpmForNoteRepeat())
}

/** Pad/key up: released through the path its pad-down used. */
export function noteRepeatPadUp(pitch: number): void {
  const path = heldPath.get(pitch) ?? (noteRepeatEmitPath(getNoteRepeatSettings(), enginePathActive) === 'host-timer' ? 'host-timer' : 'note')
  heldPath.delete(pitch)
  if (path === 'host-timer' && scheduler) {
    scheduler.stop()
    return
  }
  sink?.({ kind: 'noteOff', pitch, velocity: 0 })
}

/**
 * The live instrument host starts on Play and is retired on Stop / graph change / service restart, so the engine path
 * is re-checked whenever the transport starts or stops, and when the engine's transport sequence restarts (new service).
 * A second check shortly after covers a host that comes up just after the transport event.
 */
let lastPlaying: boolean | null = null
let lastSeq = -1
let republishTimer: ReturnType<typeof setTimeout> | null = null
function onTransportForNoteRepeat(raw: unknown): void {
  const st = raw as { playing?: unknown; seq?: unknown } | null
  if (!st || typeof st.playing !== 'boolean' || !labsOn()) return
  const seq = typeof st.seq === 'number' ? st.seq : -1
  const restarted = seq >= 0 && lastSeq >= 0 && seq < lastSeq
  lastSeq = seq
  if (st.playing === lastPlaying && !restarted) return
  lastPlaying = st.playing
  void publishNoteRepeatToEngine()
  if (republishTimer) clearTimeout(republishTimer)
  republishTimer = setTimeout(() => { republishTimer = null; void publishNoteRepeatToEngine() }, 500)
}
if (typeof window !== 'undefined') {
  try {
    window.api?.audio?.playback?.onTransportState?.(onTransportForNoteRepeat)
  } catch {
    /* no audio bridge in this window */
  }
}

/** Harness-only global: installed only when main reports test hooks on (absent in normal and packaged runs). */
export function installNoteRepeatTestGlobal(testHooks: boolean | undefined, target: object): boolean {
  if (testHooks !== true) return false
  const w = target as {
    __mmNoteRepeat?: {
      get: () => NoteRepeatSettings
      set: (s: NoteRepeatSettings) => void
      enginePath: () => boolean
      publish: () => Promise<void>
    }
  }
  w.__mmNoteRepeat = {
    get: getNoteRepeatSettings,
    set: setNoteRepeatSettings,
    enginePath: noteRepeatEnginePathActive,
    publish: publishNoteRepeatToEngine
  }
  return true
}
if (typeof window !== 'undefined') {
  try {
    void window.api?.flags?.()
      .then((f) => { installNoteRepeatTestGlobal(f?.testHooks, window) })
      .catch(() => { /* no flags bridge: keep the global absent */ })
  } catch {
    /* no preload bridge in this window */
  }
}
