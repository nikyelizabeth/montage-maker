/**
 * Note repeat (1.6.14): session settings + control-plane scheduler wiring.
 * Does not touch the audio thread; UI feeds a NoteSink (on-screen keyboard / instrument).
 */
import { useSyncExternalStore } from 'react'
import {
  DEFAULT_NOTE_REPEAT,
  NoteRepeatScheduler,
  sanitizeNoteRepeat,
  type NoteRepeatSettings
} from '../../../shared/music/noteRepeat'
import type { NoteSink } from '../../../shared/music/onScreenKeyboard'
import { projectBpmAtZero } from '../../../shared/music/samplePreview'
import { readMusic } from '../../../shared/music/model'
import { getState } from './project'

export {
  NOTE_REPEAT_LABS_ID,
  DEFAULT_NOTE_REPEAT,
  NOTE_REPEAT_RATES,
  sanitizeNoteRepeat,
  sixteenLevelsPads,
  mapPadThroughLevels,
  planNoteRepeatHits,
  noteRepeatStepMs
} from '../../../shared/music/noteRepeat'

const SETTINGS_KEY = 'montage.noteRepeat.settings'

let settings: NoteRepeatSettings = loadSettings()
const listeners = new Set<() => void>()
let scheduler: NoteRepeatScheduler | null = null
let sink: NoteSink | null = null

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

export function setNoteRepeatSettings(next: NoteRepeatSettings): void {
  settings = sanitizeNoteRepeat(next)
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    /* ignore */
  }
  emit()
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

/** Pad/key down: start note or note-repeat. */
export function noteRepeatPadDown(pitch: number, velocity: number): void {
  const s = getNoteRepeatSettings()
  if (!scheduler || !sink) {
    sink?.({ kind: 'noteOn', pitch, velocity })
    return
  }
  if (!s.enabled) {
    sink({ kind: 'noteOn', pitch, velocity })
    return
  }
  scheduler.start(s, pitch, velocity, projectBpmForNoteRepeat())
}

/** Pad/key up. */
export function noteRepeatPadUp(pitch: number): void {
  const s = getNoteRepeatSettings()
  if (!scheduler || !s.enabled) {
    sink?.({ kind: 'noteOff', pitch, velocity: 0 })
    return
  }
  scheduler.stop()
}

if (typeof window !== 'undefined') {
  const w = window as unknown as {
    __mmNoteRepeat?: {
      get: () => NoteRepeatSettings
      set: (s: NoteRepeatSettings) => void
    }
  }
  w.__mmNoteRepeat = { get: getNoteRepeatSettings, set: setNoteRepeatSettings }
}
