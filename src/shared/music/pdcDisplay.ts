/**
 * DAW-E6-3: what the Mix view shows of plugin delay compensation and per-slot load. Main sends `audio:pdc` notices (the
 * service's getPdc report or pdcChanged event: graph track ids and numbers only, never plugin paths); this module checks them
 * again in the renderer and formats the figures. Pure; no Electron, no React.
 */

/** Renderer view of one PDC report. `tracks` = own plugin latency per graph track id (samples). */
export interface PdcNotice {
  totalSamples: number
  limited: boolean
  tracks: Record<string, number>
  /** True only on a pdcChanged event sent while a take was being recorded. */
  duringRecording: boolean
  /** True when the notice comes from a pdcChanged event (a re-plan), false for a poll reply. */
  changed: boolean
}

const MAX_TRACKS = 1024
const MAX_SAMPLES = 2 ** 24
const sampleCount = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= MAX_SAMPLES

/** Checks a notice from main (untrusted IPC shape). Null when anything is off. */
export function validatePdcNotice(v: unknown): PdcNotice | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  if (!sampleCount(o['totalSamples']) || typeof o['limited'] !== 'boolean' || typeof o['duringRecording'] !== 'boolean' || typeof o['changed'] !== 'boolean') return null
  if (!Array.isArray(o['tracks']) || o['tracks'].length > MAX_TRACKS) return null
  const tracks: Record<string, number> = Object.create(null)
  for (const t of o['tracks'] as unknown[]) {
    if (typeof t !== 'object' || t === null) return null
    const id = (t as Record<string, unknown>)['track'], lat = (t as Record<string, unknown>)['latencySamples']
    if (typeof id !== 'string' || id.length < 1 || id.length > 128 || !sampleCount(lat)) return null
    tracks[id] = lat
  }
  return { totalSamples: o['totalSamples'], limited: o['limited'], tracks, duringRecording: o['duringRecording'], changed: o['changed'] }
}

/** "10.7 ms" (1 decimal); 0 samples -> "0.0 ms". A bad rate gives "– ms". */
export function latencyMs(samples: number, sampleRate: number): string {
  if (!(sampleRate > 0) || !Number.isFinite(samples)) return '– ms'
  return `${((samples * 1000) / sampleRate).toFixed(1)} ms`
}

/** "512 smp" (whole samples). */
export const latencySamplesText = (samples: number): string => `${Math.round(samples)} smp`

/** Above this share of the block budget a slot shows the shared overload warning (task: cpu > 0.9). */
export const CPU_OVERLOAD = 0.9

/** "19 %" of the block budget (whole percent; >999 % capped as ">999 %"). */
export function cpuPercent(fraction: number): string {
  if (!Number.isFinite(fraction) || fraction < 0) return '– %'
  const p = Math.round(fraction * 100)
  return p > 999 ? '>999 %' : `${p} %`
}

/** Text of the recording warning toast (once per take). */
export const PDC_RECORDING_WARNING = 'Plugin latency changed while recording; timing of this take may be off'
