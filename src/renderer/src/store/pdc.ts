import { useEffect, useSyncExternalStore } from 'react'
import { PDC_RECORDING_WARNING, validatePdcNotice, type PdcNotice } from '../../../shared/music/pdcDisplay'
import { pushToastNotification } from './notifications'

/**
 * DAW-E6-3: plugin delay compensation figures in the editor window (main's `audio:pdc` notices: track ids and sample counts
 * only). Runtime only, never stored in the project. The Mix view tells main it is open (main then polls at most 2 Hz). A
 * re-plan reported during a take shows one warning toast for that take.
 */
let latest: PdcNotice | null = null
const listeners = new Set<() => void>()
let warnedTake = -1
let takeSerial = 0

/** A take started (musicRecord.startRecording): the next re-plan during recording warns again. Also starts listening. */
export function noteTakeStarted(): void {
  takeSerial++
  startPdcNotices()
}

/** Applies one notice (exported for tests). Returns the warning text when this notice should show it, else null. */
export function applyPdcNotice(raw: unknown): string | null {
  const n = validatePdcNotice(raw)
  if (!n) return null
  latest = n
  listeners.forEach((l) => l())
  if (!n.duringRecording) return null
  if (takeSerial === warnedTake) return null
  warnedTake = takeSerial
  return PDC_RECORDING_WARNING
}

/** The latest figures, or null before the first report (tests, commands). */
export const getPdc = (): PdcNotice | null => latest

/** Clears everything (project change, tests). */
export function resetPdc(): void {
  latest = null
  warnedTake = -1
  takeSerial = 0
  listeners.forEach((l) => l())
}

let started = false
/** Starts listening once (editor window with the audio bridge). */
export function startPdcNotices(): void {
  if (started || typeof window === 'undefined' || typeof window.api?.audio?.playback?.onPdc !== 'function') return
  started = true
  window.api.audio.playback.onPdc((raw) => {
    const warn = applyPdcNotice(raw)
    if (warn) pushToastNotification(warn)
  })
}

/** Latest PDC figures; while mounted the Mix view counts as open (main polls getPdc at most 2 Hz). */
export function usePdc(watch: boolean): PdcNotice | null {
  useEffect(() => {
    if (!watch || typeof window === 'undefined' || typeof window.api?.audio?.playback?.watchPdc !== 'function') return
    startPdcNotices()
    void window.api.audio.playback.watchPdc(true).catch(() => undefined)
    return () => { void window.api.audio.playback.watchPdc(false).catch(() => undefined) }
  }, [watch])
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => latest)
}
