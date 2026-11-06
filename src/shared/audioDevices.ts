/**
 * Audio device setup (task DAW-B2, 1.6.5): the pure rules shared by main, the renderer and the tests. No Node or Electron imports.
 * The native service owns the real devices; this file validates what is sent to it, decides the fallback when a saved
 * device is gone, normalises the saved choice and builds the diagnostics text (which never holds file paths or profile names).
 */
import type { Checked } from './audioProtocol'

export const SAMPLE_RATES: readonly number[] = [44100, 48000, 88200, 96000]
export const BUFFER_SIZES: readonly number[] = [64, 128, 256, 512, 1024, 2048]
export const DEFAULT_SAMPLE_RATE = 48000
export const DEFAULT_BUFFER_FRAMES = 512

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

/** Validates an open request. Unknown fields are rejected. */
export function validateChoice(v: unknown): Checked<DeviceChoice> {
  if (!isPlain(v)) return bad('choice is not an object')
  const allowed = ['backend', 'outputId', 'inputId', 'sampleRate', 'bufferFrames']
  if (Object.keys(v).some((k) => !allowed.includes(k))) return bad('unexpected field')
  if (!isBackendId(v['backend'])) return bad('unknown backend')
  if (!validDeviceId(v['outputId'])) return bad('bad output device id')
  if (v['inputId'] !== undefined && !validDeviceId(v['inputId'])) return bad('bad input device id')
  if (typeof v['sampleRate'] !== 'number' || !SAMPLE_RATES.includes(v['sampleRate'])) return bad('unsupported sample rate')
  if (typeof v['bufferFrames'] !== 'number' || !BUFFER_SIZES.includes(v['bufferFrames'])) return bad('unsupported buffer size')
  const out: DeviceChoice = { backend: v['backend'], outputId: v['outputId'], sampleRate: v['sampleRate'], bufferFrames: v['bufferFrames'] }
  if (typeof v['inputId'] === 'string') out.inputId = v['inputId']
  return { ok: true, value: out }
}

/** Reads a saved choice from disk. Anything malformed becomes undefined (no saved choice), never an exception. */
export function normalizeDevicePrefs(v: unknown): DeviceChoice | undefined {
  const c = validateChoice(v)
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
  const bufferFrames = saved?.bufferFrames ?? DEFAULT_BUFFER_FRAMES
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
