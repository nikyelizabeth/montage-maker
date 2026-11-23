// MX-2b (audio protocol 22): wire requests for input monitoring, cue (headphone) mixes and talkback. The native side
// (native/audio-service/src/MonitorMix.h + Main.cpp) repeats every range check. Monitoring never enters the track graph.
export const MONITOR_PROTOCOL = 22
export const MONITOR_MAX_SOURCES = 32
export const MONITOR_MAX_CUES = 4
export const MONITOR_MODES = ['off', 'auto', 'manual'] as const
export type MonitorModeWire = (typeof MONITOR_MODES)[number]
export const TALKBACK_ACTIONS = ['config', 'press', 'release'] as const

/** Allowed fields per request type (the same table style as the plugin slot protocols). */
export const MONITOR_FIELDS: Record<string, string[]> = {
  monitorSource: ['source', 'inL', 'inR', 'mode', 'armed', 'gain', 'pan', 'mainLevel', 'extraFrames'],
  monitorCue: ['cue', 'outL', 'outR', 'level', 'mute', 'limiter', 'ceilingDb'],
  monitorSend: ['cue', 'source', 'level', 'post', 'mute', 'followPan', 'pan'],
  monitorTalkback: ['action', 'input', 'level', 'latch', 'autoDim', 'dimDb', 'cues'],
  monitorSection: ['gain', 'mono', 'autoMute', 'clearFeedback'], // autoMute / clearFeedback: feedback guard (MX-2i cp2)
  monitorStatus: [],
  monitorSpeakers: ['outs', 'trims', 'delays', 'bass', 'crossoverHz'], // protocol 37 (R12b-monitoring), all required
  // protocol 46 (IMM-calibration): N speakers in layout order; `tone` is the optional capped test burst
  monitorCalibration: ['outs', 'trims', 'delays', 'tone'],
}

export const CALIBRATION_MAX_SPEAKERS = 32
/** Test burst: one speaker index, level at most -20 dBFS, at most 10 s (the engine repeats the caps and stops it by itself). */
export interface CalibrationToneWire { speaker: number; levelDb: number; seconds: number }

export type MonitorRequest =
  | { type: 'monitorSource'; id: number; source: number; inL?: number; inR?: number; mode?: MonitorModeWire; armed?: boolean; gain?: number; pan?: number; mainLevel?: number; extraFrames?: number }
  | { type: 'monitorCue'; id: number; cue: number; outL?: number; outR?: number; level?: number; mute?: boolean; limiter?: boolean; ceilingDb?: number }
  | { type: 'monitorSend'; id: number; cue: number; source: number; level: number; post?: boolean; mute?: boolean; followPan?: boolean; pan?: number }
  | { type: 'monitorTalkback'; id: number; action: (typeof TALKBACK_ACTIONS)[number]; input?: number; level?: number; latch?: boolean; autoDim?: boolean; dimDb?: number; cues?: number[] }
  | { type: 'monitorSection'; id: number; gain?: number; mono?: boolean; autoMute?: boolean; clearFeedback?: boolean }
  | { type: 'monitorStatus'; id: number }
  | { type: 'monitorSpeakers'; id: number; outs: number[]; trims: number[]; delays: number[]; bass: boolean; crossoverHz: number }
  | { type: 'monitorCalibration'; id: number; outs: number[]; trims: number[]; delays: number[]; tone?: CalibrationToneWire }

type Bad = { ok: false; error: string }
const bad = (error: string): Bad => ({ ok: false, error })
const whole = (v: unknown, lo: number, hi: number): boolean => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
const num = (v: unknown, lo: number, hi: number): boolean => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const flag = (v: unknown): boolean => v === undefined || typeof v === 'boolean'
const opt = (m: Record<string, unknown>, k: string, lo: number, hi: number): boolean => m[k] === undefined || num(m[k], lo, hi)

function sourceRequestProblem(m: Record<string, unknown>): Bad | null {
  if (!whole(m['source'], 0, MONITOR_MAX_SOURCES - 1)) return bad('bad monitor source')
  if (m['inL'] !== undefined && !whole(m['inL'], 0, 63)) return bad('bad input channel')
  if (m['inR'] !== undefined && (m['inL'] === undefined || !whole(m['inR'], -1, 63))) return bad('bad input channel')
  if (m['mode'] !== undefined && !MONITOR_MODES.includes(m['mode'] as never)) return bad('bad monitor mode')
  if (!flag(m['armed'])) return bad('bad arm flag')
  if (m['extraFrames'] !== undefined && !whole(m['extraFrames'], 0, 192000)) return bad('extra latency out of range')
  if (!opt(m, 'gain', 0, 1e6) || !opt(m, 'mainLevel', 0, 1e6)) return bad('gain out of range') // the service clamps to 0..4
  return opt(m, 'pan', -1, 1) ? null : bad('pan out of range')
}

function cueRequestProblem(m: Record<string, unknown>): Bad | null {
  if (!whole(m['cue'], 0, MONITOR_MAX_CUES - 1)) return bad('bad cue')
  if (m['outL'] !== undefined || m['outR'] !== undefined) {
    if (!whole(m['outL'], -1, 63) || !whole(m['outR'], -1, 63)) return bad('bad output channel')
    if ((m['outL'] as number) < 0 !== (m['outR'] as number) < 0) return bad('a cue needs both output channels or none')
  }
  if (!opt(m, 'level', 0, 1e6)) return bad('level out of range')
  if (!flag(m['mute']) || !flag(m['limiter'])) return bad('bad flag')
  return opt(m, 'ceilingDb', -60, 0) ? null : bad('ceiling out of range')
}

function sendRequestProblem(m: Record<string, unknown>): Bad | null {
  if (!whole(m['cue'], 0, MONITOR_MAX_CUES - 1)) return bad('bad cue')
  if (!whole(m['source'], 0, MONITOR_MAX_SOURCES - 1)) return bad('bad monitor source')
  if (!num(m['level'], 0, 1e6)) return bad('level out of range')
  if (!flag(m['post']) || !flag(m['mute']) || !flag(m['followPan'])) return bad('bad flag')
  return opt(m, 'pan', -1, 1) ? null : bad('pan out of range')
}

function talkbackRequestProblem(m: Record<string, unknown>): Bad | null {
  if (!TALKBACK_ACTIONS.includes(m['action'] as never)) return bad('bad talkback action')
  if (m['action'] !== 'config') return ['input', 'level', 'latch', 'autoDim', 'dimDb', 'cues'].some((k) => m[k] !== undefined) ? bad('settings only with config') : null
  if (m['input'] !== undefined && !whole(m['input'], -1, 63)) return bad('bad input channel')
  if (!opt(m, 'level', 0, 1e6) || !opt(m, 'dimDb', -60, 0)) return bad('level out of range')
  if (!flag(m['latch']) || !flag(m['autoDim'])) return bad('bad flag')
  const cues = m['cues']
  if (cues !== undefined && !(Array.isArray(cues) && cues.length <= MONITOR_MAX_CUES && cues.every((c) => whole(c, 0, MONITOR_MAX_CUES - 1)))) return bad('bad cue list')
  return null
}

/** monitorSpeakers: Left, Right, Sub. Ranges as native MonitorSpeakers.h (trims -24..+12 dB linear, delays 0..20 ms, 40..200 Hz). */
function speakersRequestProblem(m: Record<string, unknown>): Bad | null {
  const triple = (k: string, ok: (v: unknown) => boolean): boolean => Array.isArray(m[k]) && (m[k] as unknown[]).length === 3 && (m[k] as unknown[]).every(ok)
  if (!triple('outs', (v) => whole(v, -1, 63))) return bad('bad output channel')
  if (!triple('trims', (v) => num(v, 0.0630957 * 0.999, 3.9810717 * 1.001))) return bad('trim out of range')
  if (!triple('delays', (v) => num(v, 0, 20))) return bad('delay out of range')
  if (typeof m['bass'] !== 'boolean') return bad('bad flag')
  return num(m['crossoverHz'], 40, 200) ? null : bad('crossover out of range')
}

/** monitorCalibration: 2..32 speakers, parallel arrays; same ranges as monitorSpeakers; a tone targets an existing speaker with a played output. */
function calibrationRequestProblem(m: Record<string, unknown>): Bad | null {
  const outs = m['outs'], trims = m['trims'], delays = m['delays']
  if (!Array.isArray(outs) || outs.length < 2 || outs.length > CALIBRATION_MAX_SPEAKERS) return bad('bad speaker count')
  if (!Array.isArray(trims) || !Array.isArray(delays) || trims.length !== outs.length || delays.length !== outs.length) return bad('speaker arrays differ in length')
  if (!outs.every((v) => whole(v, -1, 63))) return bad('bad output channel')
  if (!trims.every((v) => num(v, 0.0630957 * 0.999, 3.9810717 * 1.001))) return bad('trim out of range')
  if (!delays.every((v) => num(v, 0, 20))) return bad('delay out of range')
  const t = m['tone']
  if (t === undefined) return null
  if (typeof t !== 'object' || t === null || Array.isArray(t)) return bad('bad test tone')
  const tone = t as Record<string, unknown>
  if (!whole(tone['speaker'], 0, outs.length - 1) || (outs[tone['speaker'] as number] as number) < 0) return bad('bad test tone speaker')
  return num(tone['levelDb'], -60, -20) && num(tone['seconds'], 0.25, 10) ? null : bad('test tone out of range')
}

export function validateMonitorRequest(m: Record<string, unknown>): Bad | null {
  switch (m['type']) {
    case 'monitorSource':
      return sourceRequestProblem(m)
    case 'monitorCue':
      return cueRequestProblem(m)
    case 'monitorSend':
      return sendRequestProblem(m)
    case 'monitorSection':
      if (!opt(m, 'gain', 0, 1e6)) return bad('level out of range') // the service clamps to 0..4
      return flag(m['mono']) && flag(m['autoMute']) && flag(m['clearFeedback']) ? null : bad('bad flag')
    case 'monitorTalkback':
      return talkbackRequestProblem(m)
    case 'monitorSpeakers':
      return speakersRequestProblem(m)
    case 'monitorCalibration':
      return calibrationRequestProblem(m)
    default:
      return null
  }
}

/** The cue list of a talkback config as the bit mask the engine uses. */
export function talkbackCueMask(cues: readonly number[] | undefined): number {
  let mask = 0
  for (const c of cues ?? []) if (Number.isInteger(c) && c >= 0 && c < MONITOR_MAX_CUES) mask |= 1 << c
  return mask
}
