/**
 * Record-safe / record-on-signal (1.6.14): window side. Each change is one music command / undo.
 * Does not touch the audio thread; arming gates use canArmRecordSafe from the shared module.
 */
import {
  RECORD_SAFE_LABS_ID,
  sanitizeRecordOnSignal,
  type RecordOnSignalSettings
} from '../../../shared/music/recordSafe'
import { musicCommand } from './musicEdits'

export { RECORD_SAFE_LABS_ID }

export function setTrackRecordSafe(trackId: string, safe: boolean): string | null {
  return musicCommand({ op: 'setRecordSafe', id: trackId, safe })
}

export function setTrackRecordOnSignal(trackId: string, settings: RecordOnSignalSettings | null): string | null {
  if (settings === null) return musicCommand({ op: 'setRecordOnSignal', id: trackId, settings: null })
  return musicCommand({ op: 'setRecordOnSignal', id: trackId, settings: sanitizeRecordOnSignal(settings) })
}
