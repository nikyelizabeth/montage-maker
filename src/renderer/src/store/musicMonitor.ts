/**
 * MX-2i cp3b: the mixer's monitor section, cue mixes and talkback in the renderer. Main owns the settings (src/main/audio/monitorControl.ts);
 * this module asks for them, sends patches and tells the panel when something changed (a command from Ctrl K, another panel).
 * Monitoring never enters the track graph and never changes an export.
 */
import { validateRecStatus } from '../../../shared/audioProtocol'
import type { SoloMode } from '../../../shared/monitorSection'
import type { SpeakerMaps } from '../../../shared/monitorSpeakers'
import type { SpeakerCalibration } from '../../../shared/speakerCalibration'

export const MONITOR_CHANGED_EVENT = 'mm-monitor-changed'

export interface MonitorCueSend { source: number; levelDb: number; mute: boolean; pre: boolean }
export interface MonitorCue { outL: number; outR: number; levelDb: number; mute: boolean; limiter: boolean; ceilingDb: number; sends: MonitorCueSend[] }
/** At or below this a cue send is silent (main's SEND_OFF_DB). */
export const SEND_OFF_DB = -60
export interface MonitorTalkback { input: number; levelDb: number; latch: boolean; autoDim: boolean; dimDb: number; cues: number[] }
export interface MonitorUiState {
  section: { speakers: 'main' | 'alt'; trimDb: { main: number; alt: number }; dim: boolean; dimDb: number; monoCheck: boolean; mute: boolean; source: 'main' | 'cue' | 'solo'; referenceDb: number | null }
  soloActive: boolean
  /** MX2j: how a track solo is heard while playing (window setting; exports always solo in place). */
  soloMode: SoloMode
  soloExclusive: boolean
  feedbackAutoMute: boolean
  cues: MonitorCue[]
  talkback: MonitorTalkback
  talkbackOn: boolean
  /** R12b-monitoring: speaker map / trim / delay / bass management per speaker set (absent from an older main). */
  speakerMaps?: SpeakerMaps
  /** IMM-calibration: per-speaker setup of a surround/immersive layout (null/absent = stereo with the speaker maps above). */
  calibration?: SpeakerCalibration | null
}
export interface MonitorUiStatus { active: boolean; talkback: boolean; feedback: boolean; latencyMs: number | null; warnings: string[] }
export type MonitorReply = { ok: boolean; error?: string; state?: MonitorUiState; status?: MonitorUiStatus | null }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Shape check of a main reply (main already validated it; this only guards the panel against a malformed object). */
export function readMonitorReply(raw: unknown): MonitorReply {
  if (!isObj(raw)) return { ok: false, error: 'The audio engine did not answer.' }
  if (raw['ok'] !== true) return { ok: false, error: typeof raw['error'] === 'string' ? raw['error'] : 'The audio engine did not answer.' }
  const s = raw['state']
  const state = isObj(s) && isObj(s['section']) && Array.isArray(s['cues']) && isObj(s['talkback']) ? (s as unknown as MonitorUiState) : undefined
  const st = raw['status']
  const status = isObj(st) ? (st as unknown as MonitorUiStatus) : null
  return { ok: true, state, status }
}

function changed(r: MonitorReply): MonitorReply {
  if (r.ok) window.dispatchEvent(new CustomEvent(MONITOR_CHANGED_EVENT, { detail: r }))
  return r
}

export async function getMonitor(): Promise<MonitorReply> {
  return readMonitorReply(await window.api.audio.monitor.get())
}

export async function patchMonitor(patch: Record<string, unknown>): Promise<MonitorReply> {
  return changed(readMonitorReply(await window.api.audio.monitor.set(patch)))
}

/** Ctrl K: flip one speaker-section switch (dim, mono check, mute). */
export async function toggleMonitorSwitch(key: 'dim' | 'monoCheck' | 'mute'): Promise<MonitorReply> {
  const cur = await getMonitor()
  if (!cur.ok || !cur.state) return cur
  return patchMonitor({ section: { [key]: !cur.state.section[key] } })
}

export const SOLO_MODES: readonly SoloMode[] = ['in-place', 'afl', 'pfl']
/** In place -> AFL -> PFL -> In place. An unknown value starts over at In place. */
export const nextSoloMode = (m: SoloMode): SoloMode => SOLO_MODES[(SOLO_MODES.indexOf(m) + 1) % SOLO_MODES.length]!

/** Ctrl K: the next solo mode. */
export async function cycleSoloMode(): Promise<MonitorReply> {
  const cur = await getMonitor()
  if (!cur.ok || !cur.state) return cur
  return patchMonitor({ soloMode: nextSoloMode(cur.state.soloMode) })
}

/** Ctrl K / talkback button. Momentary talkback from a command acts as a latch: press turns it on, the next press turns it off. */
export async function talkback(action: 'press' | 'release'): Promise<MonitorReply> {
  return changed(readMonitorReply(await window.api.audio.monitor.talkback(action)))
}

export async function toggleTalkback(): Promise<MonitorReply> {
  const cur = await getMonitor()
  if (!cur.ok || !cur.state) return cur
  if (cur.state.talkback.latch) return talkback('press')
  return talkback(cur.state.talkbackOn ? 'release' : 'press')
}

export async function clearMonitorFeedback(): Promise<MonitorReply> {
  return changed(readMonitorReply(await window.api.audio.monitor.clearFeedback()))
}

export async function monitorStatus(): Promise<MonitorReply> {
  return readMonitorReply(await window.api.audio.monitor.status())
}

/** Whether the monitoring controls may be shown (same gate as the recorder: musicStudio flag). Never starts the service. */
export async function monitoringAvailable(): Promise<boolean> {
  return ((await window.api.audio.rec.available()) as { available?: boolean } | undefined)?.available === true
}

/** Number of recorder inputs (= monitor sources) from each validated recorder status event. */
export function onRecorderInputs(cb: (count: number) => void): () => void {
  return window.api.audio.rec.onStatus((raw) => {
    const v = validateRecStatus(raw)
    if (v.ok) cb(v.value.tracks.length)
  })
}

/** A momentary (not latched) talkback that is on must be released when the button or the window loses focus, so it never sticks on. */
export const releaseTalkOnFocusLoss = (s: Pick<MonitorUiState, 'talkbackOn' | 'talkback'>): boolean => s.talkbackOn && !s.talkback.latch

/** Short status lines for a cue that cannot be heard yet (no output pair, no sources). Empty when the cue is set up. */
export function cueHints(cue: Pick<MonitorCue, 'outL' | 'outR'>, inputs: number): { silent: string | null; noInputs: string | null } {
  return {
    silent: cue.outL < 0 || cue.outR < 0 ? 'Not sent anywhere: choose an output' : null,
    noInputs: inputs <= 0 ? 'Add record inputs to send them to this cue' : null
  }
}

/** "-6.0 dB" style readout. */
export const dbText = (v: number): string => `${v > 0 ? '+' : ''}${v.toFixed(1)} dB`
/** Output pair label: "Out 3/4", or "No output". */
export const outPairText = (l: number, r: number): string => (l < 0 || r < 0 ? 'No output' : `Out ${l + 1}/${r + 1}`)
