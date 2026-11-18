/**
 * DAW-E6-3: what the Mix view shows of plugin delay compensation and per-slot load. Main sends `audio:pdc` notices (the
 * service's getPdc report or pdcChanged event: graph track ids and numbers only, never plugin paths); this module checks them
 * again in the renderer and formats the figures. Pure; no Electron, no React.
 */

/** Renderer view of one PDC report. `tracks` = own plugin latency per graph track id (samples). */
export interface PdcNotice {
  totalSamples: number
  /** Master chain look-ahead + master plugin latency (0 from older services). */
  masterSamples: number
  /** Whole live mix delay against the timeline (= totalSamples from older services). */
  outputSamples: number
  limited: boolean
  tracks: Record<string, number>
  /** True only on a pdcChanged event sent while a take was being recorded. */
  duringRecording: boolean
  /** True when the notice comes from a pdcChanged event (a re-plan), false for a poll reply. */
  changed: boolean
  /** R12b: low-latency record mode is on in the service (false from older services). */
  lowLatency: boolean
  /** R12b: delay of the live (armed) tracks against the timeline in samples (= totalSamples when the mode is off). */
  liveSamples: number
}

const MAX_TRACKS = 1024
const MAX_SAMPLES = 2 ** 24
const sampleCount = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= MAX_SAMPLES

/** Checks a notice from main (untrusted IPC shape). Null when anything is off. */
export function validatePdcNotice(v: unknown): PdcNotice | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  if (!sampleCount(o['totalSamples']) || typeof o['limited'] !== 'boolean' || typeof o['duringRecording'] !== 'boolean' || typeof o['changed'] !== 'boolean') return null
  const master = o['masterSamples'] ?? 0, output = o['outputSamples'] ?? o['totalSamples']
  if (!sampleCount(master) || !sampleCount(output)) return null
  const lowLatency = o['lowLatency'] ?? false, live = o['liveSamples'] ?? o['totalSamples']
  if (typeof lowLatency !== 'boolean' || !sampleCount(live)) return null
  if (!Array.isArray(o['tracks']) || o['tracks'].length > MAX_TRACKS) return null
  const tracks: Record<string, number> = Object.create(null)
  for (const t of o['tracks'] as unknown[]) {
    if (typeof t !== 'object' || t === null) return null
    const id = (t as Record<string, unknown>)['track'], lat = (t as Record<string, unknown>)['latencySamples']
    if (typeof id !== 'string' || id.length < 1 || id.length > 128 || !sampleCount(lat)) return null
    tracks[id] = lat
  }
  return { totalSamples: o['totalSamples'], masterSamples: master, outputSamples: output, limited: o['limited'], tracks, duringRecording: o['duringRecording'], changed: o['changed'], lowLatency, liveSamples: live }
}

/**
 * R12b low-latency record mode: the graph track ids sent as "live" = the target audio track of every ARMED recorder strip
 * (device inputs and internal sources alike). `targets[i]` is strip i's target track id (null/undefined = the take will add
 * the track, so there is nothing to send yet). De-duplicated, in strip order.
 */
export function lowLatencyLiveTracks(armed: readonly boolean[], targets: readonly (string | null | undefined)[]): string[] {
  const out: string[] = []
  armed.forEach((a, i) => {
    const id = targets[i]
    if (a && typeof id === 'string' && id.length > 0 && !out.includes(id)) out.push(id)
  })
  return out
}

/** Recorder readout while low-latency recording is on: "Live: 1.5 ms" (delay of the armed tracks against the timeline). */
export const liveLatencyText = (liveSamples: number, sampleRate: number): string => `Live: ${latencyMs(liveSamples, sampleRate)}`

/** "10.7 ms" (1 decimal); 0 samples -> "0.0 ms". A bad rate gives "– ms". */
export function latencyMs(samples: number, sampleRate: number): string {
  if (!(sampleRate > 0) || !Number.isFinite(samples)) return '– ms'
  return `${((samples * 1000) / sampleRate).toFixed(1)} ms`
}

/** "512 samples" (whole samples; FIX-DAW-E6-3: no "smp" jargon). */
export const latencySamplesText = (samples: number): string => `${Math.round(samples)} samples`

/** Above this share of the block budget a slot shows the shared overload warning (task: cpu > 0.9). */
export const CPU_OVERLOAD = 0.9

/** "19 %" of the block budget (whole percent; >999 % capped as ">999 %"). */
export function cpuPercent(fraction: number): string {
  if (!Number.isFinite(fraction) || fraction < 0) return '– %'
  const p = Math.round(fraction * 100)
  return p > 999 ? '>999 %' : p === 0 && fraction > 0 ? '<1 %' : `${p} %`
}

/** One hosted slot's load figures (relay notice `metrics`). */
export interface SlotLoad { cpu: number; peakCpu: number; memoryMb: number; underruns: number; hostLate: number }

/** What one strip shows: its own plugin latency (from getPdc) and its slots' load together. */
export interface StripPerf {
  /** Own plugin latency in samples; null = the engine has not reported this track (no hosted plugin latency known). */
  latencySamples: number | null
  /** Sum of the slots' CPU shares (each slot runs in its own host); null = no slot reports load. */
  cpu: number | null
  peakCpu: number | null
  memoryMb: number
  /** Device xruns since the slots became ready (device-wide, so the largest count, not a sum). */
  underruns: number
  hostLate: number
  overload: boolean
}

export function stripPerf(latencySamples: number | undefined, loads: readonly SlotLoad[]): StripPerf {
  const has = loads.length > 0
  const cpu = has ? loads.reduce((a, l) => a + l.cpu, 0) : null
  return {
    latencySamples: latencySamples ?? null,
    cpu,
    peakCpu: has ? loads.reduce((a, l) => a + l.peakCpu, 0) : null,
    memoryMb: loads.reduce((a, l) => a + l.memoryMb, 0),
    underruns: loads.reduce((a, l) => Math.max(a, l.underruns), 0),
    hostLate: loads.reduce((a, l) => a + l.hostLate, 0),
    overload: cpu !== null && cpu > CPU_OVERLOAD,
  }
}

/** Strip line ("10.7 ms · 19 %") and its tooltip with every figure. Null when there is nothing to show (no plugin load and
 *  no plugin latency: a track without hosted plugins stays blank instead of "0.0 ms"). */
export function stripPerfText(p: StripPerf, sampleRate: number): { line: string; title: string } | null {
  if (!p.latencySamples && p.cpu === null) return null
  const lat = p.latencySamples === null ? null : latencyMs(p.latencySamples, sampleRate)
  const line = [lat ?? '– ms', p.cpu === null ? null : cpuPercent(p.cpu)].filter(Boolean).join(' · ')
  const parts = [`Plugin latency ${lat === null ? 'not reported' : `${lat} (${latencySamplesText(p.latencySamples!)})`}`]
  if (p.cpu !== null) {
    parts.push(`Plugin CPU ${cpuPercent(p.cpu)} of the audio block (peak ${cpuPercent(p.peakCpu ?? p.cpu)})${p.overload ? ': overloaded' : ''}`)
    parts.push(`Memory ${p.memoryMb} MB`, `Underruns ${p.underruns}`, `Late blocks ${p.hostLate}`)
  }
  return { line, title: parts.join('. ') + '.' }
}

/** Master line: the compensation the whole mix is delayed by ("PDC 21.3 ms"). */
export function pdcTotalText(totalSamples: number, limited: boolean, sampleRate: number): { line: string; title: string } {
  const ms = latencyMs(totalSamples, sampleRate)
  return {
    line: `PDC ${ms}`,
    title: `PDC total ${ms} (${latencySamplesText(totalSamples)}): the whole mix is delayed by this much so every track stays in time.${limited ? ' A plugin reports more latency than can be compensated; some tracks may be early.' : ''}`,
  }
}

/** "<1 %" -> "under 1 %", ">999 %" -> "over 999 %" for screen readers. */
const cpuSpoken = (fraction: number): string => cpuPercent(fraction).replace(/^</, 'under ').replace(/^>/, 'over ')

/** Accessible name of a strip's readout: "Audio 1 plugin latency 30.7 ms, CPU under 1 %" (+ ", overloaded"). */
export function stripPerfSpoken(name: string, p: StripPerf, sampleRate: number): string {
  const lat = p.latencySamples === null ? 'not reported' : latencyMs(p.latencySamples, sampleRate)
  const cpu = p.cpu === null ? '' : `, CPU ${cpuSpoken(p.cpu)}${p.overload ? ', overloaded' : ''}`
  return `${name} plugin latency ${lat}${cpu}`
}

/** Accessible name of the master readout: "Plugin delay compensation total 30.7 ms" (+ limit warning). */
export function pdcTotalSpoken(totalSamples: number, limited: boolean, sampleRate: number): string {
  return `Plugin delay compensation total ${latencyMs(totalSamples, sampleRate)}${limited ? ', more latency than can be compensated' : ''}`
}

/** Text of the recording warning toast (once per take). */
export const PDC_RECORDING_WARNING = 'Plugin latency changed while recording; timing of this take may be off'
