/**
 * Video monitor while recording (R13-record-video-monitor; lifecycle rule in docs/spec/2026-11-04-workspace-lifecycle.md).
 *
 * The recorder panel (components/music/RecordInputs.tsx) lives in the Music Studio's mixer and unmounts on a workspace
 * switch. The recording itself runs in the audio service and main and never stops for a switch. This module is the
 * window-level view of that recording: started once per editor window (App), it keeps the last recorder status
 * whatever workspace is on screen, so
 *  - the header shows a compact "REC" indicator with the elapsed time from every workspace;
 *  - the Music Video monitor keeps following the transport during a take (preview/followTransport.ts, unchanged) while a
 *    scrub on the video side only moves the picture: it never sends a locate to the recording transport, which would
 *    move the take's audio away from where it is placed (`linkLocateAllowed`).
 * Read-only: nothing here starts, stops or arms a recording, and nothing here starts the audio service (the status
 * events come only when the service already runs).
 */
import { useSyncExternalStore } from 'react'
import { validateRecStatus, validateTransportState, type RecStatusReport } from '../../../shared/audioProtocol'

export interface RecordMonitorState {
  /** The recorder is writing a take (count-in included). */
  recording: boolean
  /** Armed strips, for the indicator's tooltip. */
  armed: number
  /** Seconds recorded so far in this take (0 when not recording). */
  elapsedSec: number
}

const IDLE: RecordMonitorState = { recording: false, armed: 0, elapsedSec: 0 }

/**
 * Seconds of the take so far: the longest strip's recorded frames at the device rate. Without a usable rate (no
 * transport report yet) the wall clock since the take started (`sinceMs`) is used instead. Never negative.
 */
export function recordElapsedSeconds(status: Pick<RecStatusReport, 'recording' | 'tracks'>, deviceRate: number | null, sinceMs: number | null, nowMs: number): number {
  if (!status.recording) return 0
  const frames = status.tracks.reduce((m, t) => Math.max(m, t.recordedFrames), 0)
  if (deviceRate && deviceRate > 0 && frames > 0) return frames / deviceRate
  return sinceMs !== null ? Math.max(0, (nowMs - sinceMs) / 1000) : 0
}

/** "REC 0:07", "REC 1:02:03". */
export function recordIndicatorText(elapsedSec: number): string {
  const s = Math.max(0, Math.floor(elapsedSec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h > 0 ? `REC ${h}:${String(m).padStart(2, '0')}:${ss}` : `REC ${m}:${ss}`
}

/** Pure: the indicator state from one validated status report. */
export function recordMonitorFrom(status: RecStatusReport, deviceRate: number | null, sinceMs: number | null, nowMs: number): RecordMonitorState {
  if (!status.recording) return IDLE
  return { recording: true, armed: status.tracks.filter((t) => t.armed).length, elapsedSec: recordElapsedSeconds(status, deviceRate, sinceMs, nowMs) }
}

let state: RecordMonitorState = IDLE
let since: number | null = null
let rate: number | null = null
const listeners = new Set<() => void>()

function publish(next: RecordMonitorState): void {
  if (next.recording === state.recording && next.armed === state.armed && Math.floor(next.elapsedSec) === Math.floor(state.elapsedSec)) return
  state = next
  for (const l of listeners) l()
}

/** Feeds one raw recorder status event (exported for tests; `startRecordMonitor` wires it to main's events). */
export function noteRecStatus(raw: unknown, nowMs: number = Date.now()): void {
  const v = validateRecStatus(raw)
  if (!v.ok) return
  if (v.value.recording && since === null) since = nowMs
  if (!v.value.recording) since = null
  publish(recordMonitorFrom(v.value, rate, since, nowMs))
}

/** Feeds one raw transport report (only its device rate is used). */
export function noteTransportRate(raw: unknown): void {
  const v = validateTransportState(raw)
  if (v.ok && v.value.sampleRate > 0) rate = v.value.sampleRate
}

export const recordMonitorState = (): RecordMonitorState => state

/**
 * May a scrub on the Music Video monitor move the music transport? Not while a take records: the picture still moves
 * (and the follower brings it back to the recording position while the transport plays).
 */
export const linkLocateAllowed = (): boolean => !state.recording

/** Resets the window state (tests, and a window whose recorder bridge went away). */
export function resetRecordMonitor(): void {
  since = null
  rate = null
  publish(IDLE)
}

/**
 * Starts following the recorder for this window; returns the stop function. Listens only: it never asks the recorder
 * (a request could create the audio session, and video-only work never starts the audio service). Main broadcasts the
 * recorder status continuously during a take, so a window opened or reloaded mid-take shows the indicator with the
 * next report. Does nothing where no recorder bridge exists.
 */
export function startRecordMonitor(): () => void {
  const rec = typeof window !== 'undefined' ? window.api?.audio?.rec : undefined
  const playback = typeof window !== 'undefined' ? window.api?.audio?.playback : undefined
  if (!rec?.onStatus) return () => undefined
  const offStatus = rec.onStatus((raw) => noteRecStatus(raw))
  const offTransport = playback?.onTransportState ? playback.onTransportState(noteTransportRate) : () => undefined
  return () => {
    offStatus()
    offTransport()
    resetRecordMonitor()
  }
}

export function useRecordMonitor(): RecordMonitorState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    () => state
  )
}
