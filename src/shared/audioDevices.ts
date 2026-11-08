/**
 * Audio device setup (task DAW-B2, 1.6.5): the pure rules shared by main, the renderer and the tests. No Node or Electron imports.
 * The native service owns the real devices; this file validates what is sent to it, decides the fallback when a saved
 * device is gone, normalises the saved choice and builds the diagnostics text (which never holds file paths or profile names).
 */
import type { Checked } from './audioProtocol'

import { SAMPLE_RATES as SHARED_SAMPLE_RATES } from './music/timebase'

export const SAMPLE_RATES: readonly number[] = SHARED_SAMPLE_RATES
export const BUFFER_SIZES: readonly number[] = [16, 32, 64, 128, 256, 512, 1024, 2048, 4096]
/** Beyond the fixed list: only offered or accepted when the open device reports the size. */
export const MIN_BUFFER_FRAMES = 16
export const MAX_BUFFER_FRAMES = 16384
export const DEFAULT_SAMPLE_RATE = 48000
export const DEFAULT_BUFFER_FRAMES = 512
/** Sizes the Recording preset may use: never above 2048 (4096 and larger are for heavy playback only). */
export const RECORDING_PRESET_MAX_FRAMES = 2048
export const DEFAULT_RECORDING_BUFFER_FRAMES = 128

export const BACKEND_IDS = ['wasapi-shared', 'wasapi-exclusive', 'asio', 'coreaudio', 'alsa', 'jack', 'pipewire'] as const
export type BackendId = (typeof BACKEND_IDS)[number]

export const BACKEND_LABEL: Record<BackendId, string> = {
  'wasapi-shared': 'WASAPI (shared)',
  'wasapi-exclusive': 'WASAPI (exclusive)',
  asio: 'ASIO',
  coreaudio: 'CoreAudio',
  alsa: 'ALSA',
  jack: 'JACK',
  pipewire: 'PipeWire'
}

export interface BackendInfo {
  id: BackendId
  label: string
  available: boolean
  /** Why it cannot be used, shown as-is. Present when `available` is false. */
  reason?: string
}

export interface DeviceInfo {
  /** Opaque id; only ever sent back to the service after `validDeviceId`. */
  id: string
  name: string
  isDefault: boolean
  channels: number
  /** Output devices only; empty when the driver did not say. */
  sampleRates: number[]
  bufferSizes: number[]
}

export interface DeviceList {
  backend: BackendId
  outputs: DeviceInfo[]
  inputs: DeviceInfo[]
}

/** The saved or requested choice. `inputId` is optional: input is listed and meter-tested only (no recording yet). */
export interface DeviceChoice {
  backend: BackendId
  outputId: string
  inputId?: string
  sampleRate: number
  bufferFrames: number
}

export type DeviceStateName = 'closed' | 'open' | 'disconnected'

export interface DeviceState {
  state: DeviceStateName
  backend?: BackendId
  outputId?: string
  inputId?: string
  sampleRate: number
  bufferFrames: number
  xruns: number
  /** Latency the driver reports; null when it reports none. This is not a measured round trip. */
  outputLatencyMs: number | null
  inputLatencyMs: number | null
  tone: boolean
  /** Why the state last changed (for example "device removed"), shown to the user. */
  reason?: string
  /** Set when the driver runs at another rate than requested. */
  sampleRateChangedTo?: number
}

export const CLOSED_STATE: DeviceState = { state: 'closed', sampleRate: 0, bufferFrames: 0, xruns: 0, outputLatencyMs: null, inputLatencyMs: null, tone: false }

const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })
const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Ids and names are opaque: 1 to 128 characters, no control characters. Never used to build a path or a command. */
export function validDeviceId(v: unknown): v is string {
  return typeof v === 'string' && v.length >= 1 && v.length <= 128 && !/[\u0000-\u001f\u007f]/.test(v)
}

export const isBackendId = (v: unknown): v is BackendId => typeof v === 'string' && (BACKEND_IDS as readonly string[]).includes(v)

const inRange = (n: number): boolean => Number.isInteger(n) && n >= MIN_BUFFER_FRAMES && n <= MAX_BUFFER_FRAMES

/**
 * Is `n` a usable buffer size? The fixed list is always fine; any other size within 16..16384 only when the open device
 * reported it (`reported`). `'any'` (saved settings, device not known yet) accepts the whole range; resolveChoice then
 * falls back to a size the device really supports.
 */
export function validBufferSize(n: unknown, reported?: readonly number[] | 'any'): n is number {
  if (typeof n !== 'number' || !inRange(n)) return false
  if (BUFFER_SIZES.includes(n)) return true
  if (reported === 'any') return true
  return !!reported && reported.includes(n)
}

/** Sizes to list for a device: reported sizes within range (sorted); the fixed list when the device reports none. */
export function selectableBuffers(reported: readonly number[] | undefined): number[] {
  const r = (reported ?? []).filter(inRange)
  return r.length ? [...new Set(r)].sort((a, b) => a - b) : [...BUFFER_SIZES]
}

export const bufferLatencyMs = (frames: number, sampleRate: number): number => (sampleRate > 0 ? (frames / sampleRate) * 1000 : 0)

/** The short UI note for a buffer size, or null when none is needed. */
export function bufferNote(frames: number, sampleRate: number): string | null {
  const ms = bufferLatencyMs(frames, sampleRate)
  if (frames <= 32) return `Very low latency (${ms.toFixed(1)} ms per buffer). May cause dropouts on busy projects. Plugins hosted out of process add one buffer.`
  if (frames >= 4096) return `Highest latency (about ${Math.round(ms)} ms at ${sampleRate} Hz). For very heavy mixing or playback only, not for recording or live playing.`
  return null
}

/** The nearest size in `list` (ties go to the smaller, safer-for-latency size). */
export const nearestBuffer = (list: readonly number[], want: number): number => list.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a), list[0] ?? want)

/** Sizes the Recording preset may pick on this device (supported and not above 2048). */
export const recordingPresetBuffers = (reported: readonly number[] | undefined): number[] => selectableBuffers(reported).filter((b) => b <= RECORDING_PRESET_MAX_FRAMES)

export interface RecordingPreset {
  enabled: boolean
  frames: number
}
export const DEFAULT_RECORDING_PRESET: RecordingPreset = { enabled: false, frames: DEFAULT_RECORDING_BUFFER_FRAMES }

export function normalizeRecordingPreset(v: unknown): RecordingPreset {
  if (!isPlain(v)) return { ...DEFAULT_RECORDING_PRESET }
  const frames = typeof v['frames'] === 'number' && inRange(v['frames']) && v['frames'] <= RECORDING_PRESET_MAX_FRAMES ? v['frames'] : DEFAULT_RECORDING_BUFFER_FRAMES
  return { enabled: v['enabled'] === true, frames }
}

export interface BufferSwitch {
  /** Buffer size to open now, or null to leave the device alone. */
  frames: number | null
  /** Shown to the user when the preset size is not supported and another one is used. */
  notice?: string
}

/**
 * Decides the buffer size when recording state changes. The take is never touched mid-take: while a take is running
 * (`takeActive`) nothing switches, in either direction; the restore waits until the take has stopped.
 * `normal` is the buffer size the user chose for normal use; `current` is what the device runs now.
 */
export function planRecordingBuffer(args: {
  preset: RecordingPreset
  armedOrMonitoring: boolean
  takeActive: boolean
  normal: number
  current: number
  reported?: readonly number[]
}): BufferSwitch {
  const { preset, armedOrMonitoring, takeActive, normal, current, reported } = args
  if (takeActive) return { frames: null }
  if (!preset.enabled || !armedOrMonitoring) return { frames: current === normal ? null : normal }
  const allowed = recordingPresetBuffers(reported)
  const want = allowed.includes(preset.frames) ? preset.frames : nearestBuffer(allowed, preset.frames)
  const notice = want !== preset.frames ? `This device does not support a ${preset.frames}-frame buffer; recording uses ${want} frames.` : undefined
  return { frames: want === current ? null : want, ...(notice ? { notice } : {}) }
}

/** Resets the dropout counter reported for a take: the xruns of a take are those counted since it started. */
export const xrunsSince = (start: number, now: number): number => Math.max(0, now - start)

/** Validates an open request. Unknown fields are rejected. `reported` = the sizes the chosen output device reported. */
export function validateChoice(v: unknown, reported?: readonly number[] | 'any'): Checked<DeviceChoice> {
  if (!isPlain(v)) return bad('choice is not an object')
  const allowed = ['backend', 'outputId', 'inputId', 'sampleRate', 'bufferFrames']
  if (Object.keys(v).some((k) => !allowed.includes(k))) return bad('unexpected field')
  if (!isBackendId(v['backend'])) return bad('unknown backend')
  if (!validDeviceId(v['outputId'])) return bad('bad output device id')
  if (v['inputId'] !== undefined && !validDeviceId(v['inputId'])) return bad('bad input device id')
  if (typeof v['sampleRate'] !== 'number' || !SAMPLE_RATES.includes(v['sampleRate'])) return bad('unsupported sample rate')
  if (!validBufferSize(v['bufferFrames'], reported)) return bad('unsupported buffer size')
  const out: DeviceChoice = { backend: v['backend'], outputId: v['outputId'], sampleRate: v['sampleRate'], bufferFrames: v['bufferFrames'] }
  if (typeof v['inputId'] === 'string') out.inputId = v['inputId']
  return { ok: true, value: out }
}

/** Reads a saved choice from disk. Anything malformed becomes undefined (no saved choice), never an exception. */
export function normalizeDevicePrefs(v: unknown): DeviceChoice | undefined {
  const c = validateChoice(v, 'any')
  return c.ok ? c.value : undefined
}

export interface Resolved {
  /** What to open. Null when no output device exists at all. */
  choice: DeviceChoice | null
  /** Shown to the user when the saved choice could not be used. */
  notices: string[]
  /** True when `choice` differs from the saved one. The saved choice is then left untouched on disk. */
  usedFallback: boolean
}

const nearest = (list: readonly number[], want: number): number => list.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a), list[0]!)

/**
 * Decides what to open at startup. A missing device falls back to the system default with a visible notice; the saved
 * choice is never rewritten here (the caller saves only what the user picks).
 */
export function resolveChoice(saved: DeviceChoice | undefined, backends: BackendInfo[], list: DeviceList | null): Resolved {
  const notices: string[] = []
  const firstBackend = backends.find((b) => b.available)
  let backend: BackendId | undefined = saved?.backend
  if (backend && !backends.find((b) => b.id === backend)?.available) {
    notices.push(`${BACKEND_LABEL[backend]} is not available here (${backends.find((b) => b.id === backend)?.reason ?? 'not offered by this build'}); using ${firstBackend ? BACKEND_LABEL[firstBackend.id] : 'no backend'}.`)
    backend = undefined
  }
  backend ??= firstBackend?.id
  if (!backend || !list || list.backend !== backend) return { choice: null, notices, usedFallback: !!saved }
  const outputs = list.outputs
  if (outputs.length === 0) return { choice: null, notices: [...notices, 'No output device was found.'], usedFallback: !!saved }
  let out = saved && saved.backend === backend ? outputs.find((d) => d.id === saved.outputId) : undefined
  let usedFallback = !saved || saved.backend !== backend
  if (!out) {
    out = outputs.find((d) => d.isDefault) ?? outputs[0]!
    if (saved) {
      usedFallback = true
      if (saved.backend === backend) notices.push(`The saved output device is not connected; using the system default (${out.name}). Your saved choice is kept.`)
    }
  }
  let inputId: string | undefined
  if (saved?.inputId && saved.backend === backend) {
    if (list.inputs.some((d) => d.id === saved.inputId)) inputId = saved.inputId
    else {
      usedFallback = true
      notices.push('The saved input device is not connected; input is off. Your saved choice is kept.')
    }
  }
  let sampleRate = saved?.sampleRate ?? DEFAULT_SAMPLE_RATE
  if (out.sampleRates.length && !out.sampleRates.includes(sampleRate)) {
    const was = sampleRate
    sampleRate = nearest(out.sampleRates, was)
    usedFallback = true
    notices.push(`${out.name} does not offer ${was} Hz; using ${sampleRate} Hz.`)
  }
  let bufferFrames = saved?.bufferFrames ?? DEFAULT_BUFFER_FRAMES
  if (out.bufferSizes.length && !out.bufferSizes.includes(bufferFrames)) {
    const was = bufferFrames
    bufferFrames = nearestBuffer(selectableBuffers(out.bufferSizes), was)
    usedFallback = true
    notices.push(`${out.name} does not offer a ${was}-frame buffer; using ${bufferFrames} frames. Your saved choice is kept.`)
  }
  return { choice: { backend, outputId: out.id, ...(inputId ? { inputId } : {}), sampleRate, bufferFrames }, notices, usedFallback }
}

/** Defensive read of a `deviceState` event or `getDeviceState` result. */
export function parseDeviceState(v: unknown): DeviceState {
  if (!isPlain(v)) return { ...CLOSED_STATE }
  const num = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : 0)
  const lat = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null)
  const state: DeviceStateName = v['state'] === 'open' || v['state'] === 'disconnected' ? v['state'] : 'closed'
  const out: DeviceState = {
    state,
    sampleRate: num(v['sampleRate']),
    bufferFrames: num(v['bufferFrames']),
    xruns: num(v['xruns']),
    outputLatencyMs: lat(v['outputLatencyMs']),
    inputLatencyMs: lat(v['inputLatencyMs']),
    tone: v['tone'] === true
  }
  if (isBackendId(v['backend'])) out.backend = v['backend']
  if (validDeviceId(v['outputId'])) out.outputId = v['outputId']
  if (validDeviceId(v['inputId'])) out.inputId = v['inputId']
  if (typeof v['reason'] === 'string') out.reason = v['reason'].slice(0, 120)
  if (typeof v['sampleRateChangedTo'] === 'number' && Number.isFinite(v['sampleRateChangedTo'])) out.sampleRateChangedTo = v['sampleRateChangedTo']
  return out
}

export const latencyLabel = (ms: number | null): string => (ms === null ? 'not reported' : `${ms.toFixed(1)} ms`)

/** Platform support, shown in the dialog. "tested" only for what was actually run on a real machine. */
export type Support = 'tested' | 'untested' | 'not in this build'
export interface PlatformRow {
  platform: 'Windows' | 'macOS' | 'Linux'
  backend: string
  support: Support
  note: string
}
export const PLATFORM_TABLE: readonly PlatformRow[] = [
  { platform: 'Windows', backend: 'WASAPI (shared)', support: 'tested', note: 'Default. Driver and mixer set the rate.' },
  { platform: 'Windows', backend: 'WASAPI (exclusive)', support: 'untested', note: 'Built; low latency; the device may refuse it while another app uses it.' },
  { platform: 'Windows', backend: 'ASIO', support: 'not in this build', note: 'Needs the Steinberg ASIO licence agreement, which is not signed.' },
  { platform: 'macOS', backend: 'CoreAudio', support: 'untested', note: 'Planned. Not built or run.' },
  { platform: 'Linux', backend: 'ALSA', support: 'untested', note: 'Planned. Not built or run.' },
  { platform: 'Linux', backend: 'JACK', support: 'untested', note: 'Planned. Not built or run.' },
  { platform: 'Linux', backend: 'PipeWire', support: 'untested', note: 'Planned. Not built or run.' }
]

/** Not built here (1.6.6 and later); the dialog says so instead of hiding them. */
export const PLANNED_FEATURES: readonly string[] = ['Round-trip latency calibration (not measured)', 'Latency compensation', 'Advanced channel routing', 'Clock-source selection', 'MIDI recording']

/** Removes anything that looks like a file path, a user folder or a given private name. Applied to diagnostics before they are shown or copied. */
export function redactDiagnostics(text: string, privateNames: readonly string[] = []): string {
  let t = text
  for (const n of privateNames) if (n.trim().length >= 2) t = t.split(n).join('[name]')
  t = t.replace(/[A-Za-z]:[\\/][^\s"'<>|]*/g, '[path]')
  t = t.replace(/\\\\[^\s"'<>|]+/g, '[path]')
  t = t.replace(/(^|[\s"'(])\/(?:Users|home|var|tmp|mnt|opt|etc)\/[^\s"')]*/g, '$1[path]')
  t = t.replace(/[^\s@]+@[^\s@]+\.[A-Za-z]{2,}/g, '[email]')
  return t
}

export interface DiagnosticsInput {
  engine: string
  engineStatus: string
  platform: string
  backends: BackendInfo[]
  list: DeviceList | null
  state: DeviceState
  notices: string[]
  privateNames?: readonly string[]
}

/** Plain-text diagnostics that are safe to copy: no project names, no profile names, no file paths. */
export function buildDiagnostics(d: DiagnosticsInput): string {
  const lines: string[] = ['Audio diagnostics', `Engine: ${d.engine} (${d.engineStatus})`, `Platform: ${d.platform}`, '']
  lines.push('Backends:')
  for (const b of d.backends) lines.push(`  ${b.label}: ${b.available ? 'available' : `not available (${b.reason ?? 'unknown'})`}`)
  if (d.list) {
    lines.push('', `Output devices (${BACKEND_LABEL[d.list.backend]}):`)
    for (const o of d.list.outputs) lines.push(`  ${o.name}${o.isDefault ? ' [default]' : ''}, ${o.channels} ch`)
    lines.push('Input devices:')
    for (const i of d.list.inputs) lines.push(`  ${i.name}${i.isDefault ? ' [default]' : ''}, ${i.channels} ch`)
  }
  const s = d.state
  lines.push('', `Device state: ${s.state}${s.reason ? ` (${s.reason})` : ''}`)
  if (s.state !== 'closed') {
    lines.push(`  Sample rate: ${s.sampleRate} Hz${s.sampleRateChangedTo ? ` (driver changed it to ${s.sampleRateChangedTo} Hz)` : ''}`)
    lines.push(`  Buffer: ${s.bufferFrames} frames`)
    lines.push(`  Reported output latency: ${latencyLabel(s.outputLatencyMs)}; input: ${latencyLabel(s.inputLatencyMs)}`)
    lines.push(`  Dropouts (xruns): ${s.xruns}`)
  }
  lines.push('  Round-trip latency: not measured')
  if (d.notices.length) lines.push('', 'Notices:', ...d.notices.map((n) => `  ${n}`))
  return redactDiagnostics(lines.join('\n'), d.privateNames ?? [])
}
