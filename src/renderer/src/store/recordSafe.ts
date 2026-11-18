/**
 * Record-safe / record-on-signal (1.6.14): window side. Each change is one music command / undo.
 * After a change (and after undo/redo of those fields), push live settings to an already-armed strip
 * so the service learns record-safe immediately (native disarms when safe turns on).
 * Does not touch the audio thread; arming gates use canArmRecordSafe from the shared module.
 */
import { validateRecStatus } from '../../../shared/audioProtocol'
import { readMusic } from '../../../shared/music/model'
import {
  RECORD_SAFE_LABS_ID,
  sanitizeRecordOnSignal,
  type RecordOnSignalSettings
} from '../../../shared/music/recordSafe'
import { musicCommand } from './musicEdits'
import { labsRecordSafeOn, recTrackLiveSettingsPayload } from './musicRecord'
import * as store from './project'

export { RECORD_SAFE_LABS_ID }

/** Fingerprint of every audio track's record-safe / record-on-signal fields (for undo/redo sync). */
function settingsFingerprint(): string {
  const read = readMusic(store.getState().project.music)
  if (read.status !== 'ok') return ''
  return read.section.tracks
    .filter((t) => t.type === 'audio')
    .map((t) => {
      const s = t.recordOnSignal
      return `${t.id}:${t.recordSafe === true ? 1 : 0}:${s ? `${s.enabled ? 1 : 0},${s.thresholdDb},${s.preRollSamples}` : ''}`
    })
    .join('|')
}

let syncStarted = false
let lastFingerprint = ''

/**
 * Pushes the current project settings to the service for one armed strip.
 * No-op when Labs is off, the strip is not armed, or the recorder API is missing.
 */
export async function pushArmedRecordSettings(trackId: string): Promise<void> {
  if (!labsRecordSafeOn()) return
  const api = typeof window !== 'undefined' ? window.api?.audio?.rec : undefined
  if (!api) return
  const read = readMusic(store.getState().project.music)
  if (read.status !== 'ok') return
  const audio = read.section.tracks.filter((t) => t.type === 'audio')
  const ordinal = audio.findIndex((t) => t.id === trackId)
  if (ordinal < 0) return
  let raw: unknown
  try {
    raw = await api.status()
  } catch {
    return
  }
  const st = validateRecStatus((raw as { status?: unknown })?.status ?? raw)
  if (!st.ok) return
  if (st.value.tracks[ordinal]?.armed !== true) return
  const track = audio[ordinal]
  const payload = recTrackLiveSettingsPayload(track, st.value.recording === true)
  try {
    await api.track(ordinal, payload)
  } catch {
    // Service gone or refused; the next arm / status refresh will resync.
  }
}

function syncAllArmedFromProject(): void {
  if (!labsRecordSafeOn()) return
  const read = readMusic(store.getState().project.music)
  if (read.status !== 'ok') return
  for (const t of read.section.tracks) {
    if (t.type === 'audio') void pushArmedRecordSettings(t.id)
  }
}

/** Subscribe once so undo/redo of record-safe / record-on-signal also reach an armed strip. */
function ensureUndoSync(): void {
  if (syncStarted) return
  syncStarted = true
  lastFingerprint = settingsFingerprint()
  store.subscribe(() => {
    const next = settingsFingerprint()
    if (next === lastFingerprint) return
    lastFingerprint = next
    syncAllArmedFromProject()
  })
}

export function setTrackRecordSafe(trackId: string, safe: boolean): string | null {
  ensureUndoSync()
  const err = musicCommand({ op: 'setRecordSafe', id: trackId, safe })
  if (!err) {
    lastFingerprint = settingsFingerprint()
    void pushArmedRecordSettings(trackId)
  }
  return err
}

export function setTrackRecordOnSignal(trackId: string, settings: RecordOnSignalSettings | null): string | null {
  ensureUndoSync()
  const err =
    settings === null
      ? musicCommand({ op: 'setRecordOnSignal', id: trackId, settings: null })
      : musicCommand({ op: 'setRecordOnSignal', id: trackId, settings: sanitizeRecordOnSignal(settings) })
  if (!err) {
    lastFingerprint = settingsFingerprint()
    void pushArmedRecordSettings(trackId)
  }
  return err
}
