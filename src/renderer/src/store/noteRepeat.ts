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
  liveInstrumentWireTrack,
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
  noteRepeatSetPayload,
  liveInstrumentWireTrack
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

function currentWireTrack(): number {
  const read = readMusic(getState().project.music)
  if (read.status !== 'ok') return 0
  return liveInstrumentWireTrack(read.section.tracks, musicSelection().track)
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
      track: currentWireTrack(),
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

/** Pad/key down: engine path = one note-on; otherwise host-timer scheduler or passthrough. */
export function noteRepeatPadDown(pitch: number, velocity: number): void {
  const s = getNoteRepeatSettings()
  const path = noteRepeatEmitPath(s, enginePathActive)
  if (!scheduler || !sink) {
    sink?.({ kind: 'noteOn', pitch, velocity })
    return
  }
  if (path === 'passthrough' || path === 'engine') {
    scheduler.stop()
    sink({ kind: 'noteOn', pitch, velocity })
    return
  }
  scheduler.start(s, pitch, velocity, projectBpmForNoteRepeat())
}

/** Pad/key up. */
export function noteRepeatPadUp(pitch: number): void {
  const path = noteRepeatEmitPath(getNoteRepeatSettings(), enginePathActive)
  if (path === 'host-timer' && scheduler) {
    scheduler.stop()
    return
  }
  sink?.({ kind: 'noteOff', pitch, velocity: 0 })
}

if (typeof window !== 'undefined') {
  const w = window as unknown as {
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
}
