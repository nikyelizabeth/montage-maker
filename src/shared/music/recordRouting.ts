// Record sources and rate conversion for recording (R12b-resampling). Pure and Electron-free.
//
// Record source: what an audio track records. Today the engine records device inputs only; the internal sources (another
// track's output, a bus or aux return, the master) are the model the engine side follows (bounded tap after the track's
// fader, read by RecEngine like an input channel). This module decides which sources a target track may record and why not.
//
// Feedback rule: a target may not record a signal its own output reaches (outputs and sends, through any number of buses),
// because the recorded audio would come back into the source while it is monitored. The master is the exception every DAW
// makes for "print the mix": the master may be recorded, and the target's own output is left out of the mix while it records
// (`silenceTarget`), so the take never contains itself.
//
// Rates: the engine runs at the device rate. When the device cannot run at the project rate, positions sent to the engine are
// converted to device samples, and the finished take is placed back in project samples. The recorded WAV keeps its own rate;
// playback and export convert it to the project rate with the same resampler as every imported file of another rate
// (FFmpeg swresample, LGPL, in both the private and the public-safe builds: see docs/CODEC-LICENSING.md). Conversion is exact
// integer rounding (BigInt), so a position survives project -> device -> project within one sample at any length.
import { feedsReach, type MusicSection } from './model'

export type RecordSource =
  | { kind: 'input'; channels: number[] }
  | { kind: 'track'; id: string }
  | { kind: 'bus'; id: string }
  | { kind: 'master' }

export const INPUT_SOURCE_MAX_CHANNELS = 8
const TRACK_SOURCE_TYPES: readonly string[] = ['audio', 'midi', 'instrument', 'drum']
const BUS_SOURCE_TYPES: readonly string[] = ['bus', 'aux', 'folder']

export type SourceCheck = { ok: true; silenceTarget: boolean } | { ok: false; reason: string }

/** Whether `targetId` (an audio track) may record `source`, and why not. `deviceInputs` bounds input channels. */
export function checkRecordSource(section: MusicSection, targetId: string, source: RecordSource, deviceInputs: number): SourceCheck {
  const target = section.tracks.find((t) => t.id === targetId)
  if (!target) return { ok: false, reason: 'The track to record on is not in the project.' }
  if (target.type !== 'audio') return { ok: false, reason: 'Only audio tracks can record.' }
  switch (source.kind) {
    case 'input': {
      const ch = source.channels
      if (!Array.isArray(ch) || ch.length < 1 || ch.length > INPUT_SOURCE_MAX_CHANNELS) return { ok: false, reason: `Choose 1 to ${INPUT_SOURCE_MAX_CHANNELS} input channels.` }
      if (ch.some((c) => !Number.isInteger(c) || c < 0)) return { ok: false, reason: 'An input channel number is not valid.' }
      if (new Set(ch).size !== ch.length) return { ok: false, reason: 'The same input channel is chosen twice.' }
      if (ch.some((c) => c >= deviceInputs)) return { ok: false, reason: deviceInputs > 0 ? `The audio device has ${deviceInputs} input${deviceInputs === 1 ? '' : 's'}.` : 'No audio input is open.' }
      return { ok: true, silenceTarget: false }
    }
    case 'master':
      return { ok: true, silenceTarget: true }
    case 'track':
    case 'bus': {
      const src = section.tracks.find((t) => t.id === source.id)
      if (!src) return { ok: false, reason: 'That source is not in the project.' }
      const kinds = source.kind === 'track' ? TRACK_SOURCE_TYPES : BUS_SOURCE_TYPES
      if (!kinds.includes(src.type)) return { ok: false, reason: source.kind === 'track' ? 'That is not a track with its own output.' : 'That is not a bus.' }
      if (src.id === target.id) return { ok: false, reason: 'A track cannot record its own output.' }
      if (feedsReach(section, target.id, src.id)) return { ok: false, reason: `${target.name} already plays into ${src.name}, so recording it would feed back.` }
      return { ok: true, silenceTarget: false }
    }
  }
}

export interface RecordSourceOption { source: RecordSource; label: string; disabledReason?: string }

/** Picker rows for a target track: inputs (mono, then stereo pairs), tracks, buses, master. Disabled rows carry the reason. */
export function recordSourceOptions(section: MusicSection, targetId: string, deviceInputs: number): RecordSourceOption[] {
  const rows: RecordSource[] = []
  const n = Math.max(0, Math.min(64, Math.floor(deviceInputs)))
  for (let c = 0; c < n; c++) rows.push({ kind: 'input', channels: [c] })
  for (let c = 0; c + 1 < n; c += 2) rows.push({ kind: 'input', channels: [c, c + 1] })
  for (const t of section.tracks) {
    if (TRACK_SOURCE_TYPES.includes(t.type)) rows.push({ kind: 'track', id: t.id })
    else if (BUS_SOURCE_TYPES.includes(t.type)) rows.push({ kind: 'bus', id: t.id })
  }
  rows.push({ kind: 'master' })
  return rows.map((source) => {
    const check = checkRecordSource(section, targetId, source, deviceInputs)
    return { source, label: recordSourceLabel(section, source), ...(check.ok ? {} : { disabledReason: check.reason }) }
  })
}

export function recordSourceLabel(section: MusicSection, s: RecordSource): string {
  switch (s.kind) {
    case 'input': return s.channels.length === 1 ? `Input ${s.channels[0]! + 1}` : s.channels.length === 2 && s.channels[1] === s.channels[0]! + 1 ? `Inputs ${s.channels[0]! + 1}+${s.channels[1]! + 1}` : `Inputs ${s.channels.map((c) => c + 1).join(', ')}`
    case 'master': return 'Master'
    case 'track':
    case 'bus': return section.tracks.find((t) => t.id === s.id)?.name ?? 'Missing source'
  }
}

// ---- rate conversion ---------------------------------------------------------------------------------------------------

function validRate(r: number): boolean { return Number.isInteger(r) && r >= 8000 && r <= 384000 }

/** `samples` at rate `from` expressed at rate `to`, rounded half away from zero, exact for any safe integer. */
export function convertSamples(samples: number, from: number, to: number): number {
  if (!Number.isSafeInteger(samples)) throw new Error('sample position is not a safe integer')
  if (!validRate(from) || !validRate(to)) throw new Error('sample rate out of range')
  if (from === to) return samples
  const num = BigInt(samples) * BigInt(to)
  const den = BigInt(from)
  const neg = num < 0n
  const a = neg ? -num : num
  const q = (2n * a + den) / (2n * den)
  const out = Number(neg ? -q : q)
  if (!Number.isSafeInteger(out)) throw new Error('converted position is out of range')
  return out
}

export interface RecordWindow { punchIn?: number; punchOut?: number; loopStart?: number; loopEnd?: number }

/** Record start positions in project samples -> engine (device) samples. Identity when the rates match or the engine rate is unknown. */
export function startForEngine<T extends { window: RecordWindow; playFrom: number }>(start: T, projectRate: number, engineRate: number | null | undefined): T {
  if (!engineRate || engineRate === projectRate || !validRate(engineRate) || !validRate(projectRate)) return start
  const c = (v: number | undefined): number | undefined => v === undefined ? undefined : convertSamples(v, projectRate, engineRate)
  const w: RecordWindow = {}
  for (const k of ['punchIn', 'punchOut', 'loopStart', 'loopEnd'] as const) { const v = c(start.window[k]); if (v !== undefined) w[k] = v }
  return { ...start, window: w, playFrom: c(start.playFrom)! }
}

/** A finished take's placement (engine samples at `takeRate`) in project samples: start, source offset and length. */
export function placementAtProjectRate(p: { start: number; sourceStart: number; length: number }, takeRate: number, projectRate: number): { start: number; sourceStart: number; length: number } {
  if (takeRate === projectRate) return p
  const start = convertSamples(p.start, takeRate, projectRate)
  const sourceStart = convertSamples(p.sourceStart, takeRate, projectRate)
  // The end is converted, not the length, so consecutive loop passes stay seamless (no one-sample gaps or overlaps).
  const end = convertSamples(p.start + p.length, takeRate, projectRate)
  return { start, sourceStart, length: end - start }
}
