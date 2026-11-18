import { useEffect, useSyncExternalStore } from 'react'
import { PDC_RECORDING_WARNING, validatePdcNotice, type PdcNotice } from '../../../shared/music/pdcDisplay'
import { pushToastNotification } from './notifications'
import { onLoad } from './project'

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

/*
 * R12b low-latency record mode, the renderer side of main's PdcPoller.setLowLatency. Session state only: never stored in the
 * project; a project load (open, new, restore) or a relaunch starts with it off. `lowKey` = the live track list the service
 * last accepted while on (a refused send, e.g. during a take, leaves it unchanged so the next sync sends again).
 */
let lowOn = false
let lowKey = ''
const lowListeners = new Set<() => void>()
const notifyLow = (): void => lowListeners.forEach((l) => l())

async function sendLowLatency(on: boolean, tracks: readonly string[]): Promise<string | null> {
  const fn = typeof window === 'undefined' ? undefined : window.api?.audio?.playback?.setLowLatency
  if (typeof fn !== 'function') return 'Low-latency recording needs the audio service.'
  try {
    const r = (await fn(on, [...tracks])) as { ok?: unknown; error?: unknown } | null
    if (r?.ok === true) return null
    return typeof r?.error === 'string' ? r.error : 'The audio service did not answer.'
  } catch {
    return 'The audio service did not answer.'
  }
}

/** Whether low-latency recording is on (what the user chose and the service accepted). */
export const getLowLatency = (): boolean => lowOn

/** Switches low-latency recording; `tracks` = the live graph track ids (lowLatencyLiveTracks). Error text, or null when done. */
export async function setLowLatencyRecord(on: boolean, tracks: readonly string[]): Promise<string | null> {
  startPdcNotices()
  const err = await sendLowLatency(on, on ? tracks : [])
  if (err) return err
  lowOn = on
  lowKey = on ? tracks.join('\n') : ''
  notifyLow()
  return null
}

/** Armed strips or their targets changed, or a take ended: re-send the live list while the mode is on (no-op otherwise). */
export function syncLowLatencyTracks(tracks: readonly string[]): void {
  const key = tracks.join('\n')
  if (!lowOn || key === lowKey) return
  void sendLowLatency(true, tracks).then((err) => { if (!err && lowOn) lowKey = key })
}

/** Back to off without asking the service (project load: main's session state is switched off with the session). */
export function resetLowLatency(): void {
  if (!lowOn && !lowKey) return
  const wasOn = lowOn
  lowOn = false
  lowKey = ''
  notifyLow()
  if (wasOn) void sendLowLatency(false, []) // the session may continue across the load: make sure the service is off too
}
onLoad(() => resetLowLatency())

export function useLowLatency(): boolean {
  return useSyncExternalStore((l) => { lowListeners.add(l); return () => lowListeners.delete(l) }, () => lowOn)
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
